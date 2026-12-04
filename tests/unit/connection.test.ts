import { RTCPeerConnection } from "react-native-webrtc";
import { acceptAnswer, createClientConnection, createHostConnection, createHostSession, parseMessage, sendMessage, waitForIceGathering } from "@/multiplayer/connection";

jest.mock("react-native-webrtc", () => {
  const failures: { offer: boolean; answer: boolean; localDescription: boolean; remoteDescription: boolean; missingLocalDescription: boolean } = {
    offer: false,
    answer: false,
    localDescription: false,
    remoteDescription: false,
    missingLocalDescription: false,
  };
  class Channel {
    label = "game";
    readyState = "connecting";
    listeners: Record<string, Function[]> = {};
    send = jest.fn();
    addEventListener(type: string, fn: Function) { (this.listeners[type] ??= []).push(fn); }
    emit(type: string, event = {}) { this.listeners[type]?.forEach(fn => fn(event)); }
    close() { this.readyState = "closed"; this.emit("close"); }
  }
  class Peer {
    static instances: Peer[] = [];
    static failures = failures;
    iceGatheringState = "complete";
    connectionState = "new";
    signalingState = "stable";
    localDescription: any;
    channel = new Channel();
    listeners: Record<string, Function[]> = {};
    configuration: unknown;
    constructor(configuration?: unknown) {
      this.configuration = configuration;
      Peer.instances.push(this);
    }
    addEventListener(type: string, fn: Function) { (this.listeners[type] ??= []).push(fn); }
    removeEventListener(type: string, fn: Function) { this.listeners[type] = this.listeners[type]?.filter(f => f !== fn); }
    createDataChannel() { return this.channel; }
    async createOffer() {
      if (failures.offer) throw new Error("offer failed");
      return { type: "offer", sdp: "offer-with-candidates" };
    }
    async createAnswer() {
      if (failures.answer) throw new Error("answer failed");
      return { type: "answer", sdp: "answer-with-candidates" };
    }
    async setLocalDescription(value: any) {
      this.localDescription = failures.missingLocalDescription ? null : { ...value, toJSON: () => value };
      this.signalingState = value.type === "offer" ? "have-local-offer" : "stable";
    }
    async setRemoteDescription(value: any) {
      if (failures.remoteDescription) throw new Error("remote description failed");
      this.signalingState = "stable";
      void value;
    }
    close() { this.connectionState = "closed"; this.channel.close(); }
  }
  return { RTCPeerConnection: Peer, RTCSessionDescription: class { constructor(value: object) { Object.assign(this, value); } } };
});
const peers = () => (RTCPeerConnection as any).instances as any[];
const failures = () => (RTCPeerConnection as any).failures;
type MockChannel = {
  readyState: string;
  send: jest.Mock;
  emit: (type: string, event?: {}) => void;
  close: () => void;
};
const mockChannels = () => peers().map(peer => peer.channel as MockChannel);
const readyAllGuests = (fromIndex = 0) => {
  for (const channel of mockChannels().slice(fromIndex)) {
    channel.emit("message", { data: JSON.stringify({ type: "PLAYER_READY", options: { difficulty: "easy", handedness: "right", microgamesEnabled: true, reducedMotion: false } }) });
  }
};
beforeEach(() => {
  peers().length = 0;
  Object.assign(failures(), { offer: false, answer: false, localDescription: false, remoteDescription: false, missingLocalDescription: false });
});

test("exports complete offer and answer text and applies the answer to its host peer", async () => {
  const host = await createHostConnection();
  const client = await createClientConnection(host.offerText);
  expect(peers().map(peer => peer.configuration)).toEqual([{ iceServers: [] }, { iceServers: [] }]);
  expect(JSON.parse(host.offerText)).toEqual({ type: "offer", sdp: "offer-with-candidates" });
  expect(JSON.parse(client.answerText).type).toBe("answer");
  await acceptAnswer(host.pc, client.answerText);
  await expect(host.pc.setRemoteDescription).resolves.toBeUndefined();
  await expect(acceptAnswer(host.pc, client.answerText)).rejects.toThrow("not waiting");
  expect(() => client.send({ type: "SUBMIT_ACTION", turn: 0, action: { type: "SUPPORT" } })).toThrow("not arrived");
});

test("rejects malformed signaling and messages and sending before open", async () => {
  await expect(createClientConnection('{"type":"answer","sdp":"x"}')).rejects.toThrow("offer");
  expect(peers()).toHaveLength(0);
  expect(() => parseMessage('{"type":"SUBMIT_ACTION","turn":0,"action":{"type":"CHEAT"}}')).toThrow();
  expect(() => parseMessage("{" )).toThrow(SyntaxError);
  expect(() => parseMessage(JSON.stringify({ type: "TURN_RESULT", turn: 2, state: { turn: 1 } }))).toThrow("Invalid game message");
  expect(() => parseMessage(JSON.stringify({ type: "SUBMIT_ACTION", turn: -1, action: { type: "SUPPORT" } }))).toThrow("Invalid game message");
  expect(() => parseMessage(JSON.stringify({ type: "SUBMIT_ACTION", turn: 0, action: { type: "DEFEND" } }))).toThrow("Invalid game message");
  expect(parseMessage(JSON.stringify({ type: "SUBMIT_ACTION", turn: 0, action: { type: "PASS" } }))).toMatchObject({ action: { type: "PASS" } });
  expect(parseMessage(JSON.stringify({ type: "SUBMIT_ACTION", turn: 0, action: { type: "USE_ITEM" } }))).toMatchObject({ action: { type: "USE_ITEM" } });
  const host = await createHostConnection();
  expect(() => sendMessage(host.channel, { type: "SUBMIT_ACTION", turn: 0, action: { type: "SUPPORT" } })).toThrow("not open");
});

test("failed native offer creation closes the partially created peer", async () => {
  failures().offer = true;
  await expect(createHostConnection()).rejects.toThrow("offer failed");
  expect(peers()[0].connectionState).toBe("closed");
  expect(peers()[0].channel.readyState).toBe("closed");
});

test.each([
  ["answer", "answer failed"],
  ["local description", "Missing local answer."],
] as const)("client cleans up after %s creation fails", async (_scenario, message) => {
  if (_scenario === "answer") failures().answer = true;
  else failures().missingLocalDescription = true;
  await expect(createClientConnection(JSON.stringify({ type: "offer", sdp: "valid" }))).rejects.toThrow(message);
  expect(peers()).toHaveLength(1);
  expect(peers()[0].connectionState).toBe("closed");
  expect(peers()[0].channel.readyState).toBe("closed");
});

test("invalid answers and remote-description failures leave host cleanup safe", async () => {
  const host = await createHostConnection();
  await expect(acceptAnswer(host.pc, "not-json")).rejects.toThrow();
  failures().remoteDescription = true;
  await expect(acceptAnswer(host.pc, JSON.stringify({ type: "answer", sdp: "valid" }))).rejects.toThrow("remote description failed");
  const fresh = await createHostConnection();
  failures().remoteDescription = false;
  await acceptAnswer(fresh.pc, JSON.stringify({ type: "answer", sdp: "valid" }));
  await expect(acceptAnswer(fresh.pc, JSON.stringify({ type: "answer", sdp: "valid" }))).rejects.toThrow("not waiting");
  host.close();
  fresh.close();
});

test("ICE gathering rejects a failed peer and clears its listeners", async () => {
  const pc = new RTCPeerConnection();
  pc.iceGatheringState = "gathering";
  const waiting = waitForIceGathering(pc, 1000);
  const rejected = expect(waiting).rejects.toThrow("closed or failed");
  pc.connectionState = "failed";
  (pc as any).listeners.connectionstatechange?.forEach((fn: Function) => fn());
  await rejected;
  expect((pc as any).listeners.icegatheringstatechange).toEqual([]);
  expect((pc as any).listeners.connectionstatechange).toEqual([]);
});

test("failed peer connections report transport errors and close their channels", async () => {
  const onError = jest.fn();
  const host = await createHostConnection({ onError });
  const peer = peers()[0];
  peer.connectionState = "failed";
  peer.listeners.connectionstatechange.forEach((fn: Function) => fn());
  expect(onError).toHaveBeenCalledWith(new Error("Player connection failed."));
  expect(peer.channel.readyState).toBe("closed");
  host.close();
});

test("channel reports malformed and non-text packets without forwarding them", async () => {
  const onError = jest.fn();
  const onMessage = jest.fn();
  const host = await createHostConnection({ onError, onMessage });
  (host.channel as unknown as MockChannel).emit("message", { data: "not-json" });
  (host.channel as unknown as MockChannel).emit("message", { data: new ArrayBuffer(2) });
  expect(onError).toHaveBeenCalledTimes(2);
  expect(onMessage).not.toHaveBeenCalled();
  (host.channel as unknown as MockChannel).emit("error");
  expect(onError).toHaveBeenLastCalledWith(new Error("Game channel failed."));
  host.close();
});

test("ICE completion waits and timeout removes listeners", async () => {
  jest.useFakeTimers();
  try {
    const pc = new RTCPeerConnection();
    pc.iceGatheringState = "gathering";
    const waiting = waitForIceGathering(pc, 100);
    const rejected = expect(waiting).rejects.toThrow("timed out");
    jest.advanceTimersByTime(100);
    await rejected;
    expect((pc as any).listeners.icegatheringstatechange).toEqual([]);
  } finally { jest.useRealTimers(); }
});

test("host collects one action per participant, rejects stale turns, and broadcasts authoritative state", async () => {
  const resolveTurn = jest.fn((state, actions) => ({ turn: state.turn + 1, count: actions.size }));
  const session = createHostSession({ hostPlayerId: "host", initialState: { turn: 0 }, resolveTurn });
  await session.addPlayer("p2");
  await session.addPlayer("p3");
  expect(() => session.start()).toThrow("Wait");
  peers().forEach(p => { p.channel.readyState = "open"; });
  readyAllGuests();
  session.start();
  const receive = (index: number, turn = 0) => mockChannels()[index].emit("message", {
    data: JSON.stringify({ type: "SUBMIT_ACTION", turn, action: { type: "SUPPORT" } }),
  });
  receive(0, 99);
  receive(0);
  receive(0);
  expect(session.submitHostAction(0, { type: "SUPPORT" })).toBe(true);
  expect(resolveTurn).not.toHaveBeenCalled();
  receive(1);
  expect(resolveTurn).toHaveBeenCalledTimes(1);
  expect(session.state.turn).toBe(1);
  expect(peers()[0].channel.send).toHaveBeenLastCalledWith(JSON.stringify({ type: "TURN_RESULT", turn: 1, state: { turn: 1, count: 3 } }));
  session.close();
  expect(peers().every(p => p.connectionState === "closed")).toBe(true);
});

test("explicit timeout can resolve missing actions and disconnect drops a participant", async () => {
  const resolver = jest.fn((state) => ({ turn: state.turn + 1 }));
  const session = createHostSession({ hostPlayerId: "host", initialState: { turn: 0 }, resolveTurn: resolver });
  await session.addPlayer("p2");
  peers()[0].channel.readyState = "open";
  readyAllGuests();
  session.start();
  session.finishTurn();
  session.submitHostAction(1, { type: "SUPPORT" });
  session.removePlayer("p2");
  expect(resolver).toHaveBeenCalledTimes(2);
  session.close();
});

test("host session rejects duplicate identities, invalid resolvers, and operations after close", async () => {
  const session = createHostSession({
    hostPlayerId: "host",
    initialState: { turn: 0 },
    resolveTurn: state => ({ turn: state.turn }),
  });
  await expect(session.addPlayer("host")).rejects.toThrow("unique");
  await session.addPlayer("guest");
  await expect(session.addPlayer("guest")).rejects.toThrow("unique");
  peers()[0].channel.readyState = "open";
  readyAllGuests();
  session.start();
  expect(() => session.finishTurn()).toThrow("advance the turn");
  session.close();
  expect(() => session.finishTurn()).toThrow("active session");
  await expect(session.addPlayer("late")).rejects.toThrow("open lobby");
  expect(peers()).toHaveLength(1);
});

test("connection setup rejects malformed answers and reports the missing pending offer", async () => {
  const session = createHostSession({ hostPlayerId: "host", initialState: { turn: 0 }, resolveTurn: state => ({ turn: state.turn + 1 }) });
  await expect(session.acceptAnswer("unknown", "{}" )).rejects.toThrow("No offer exists");
  const offer = await session.addPlayer("guest");
  await expect(session.acceptAnswer("guest", "not-json")).rejects.toThrow();
  expect(offer).toContain('"type":"offer"');
  session.close();
});

test("broken participant send does not block broadcasts to other peers", async () => {
  const onError = jest.fn();
  const isolated = createHostSession({ hostPlayerId: "host", initialState: { turn: 0 }, resolveTurn: state => ({ turn: state.turn + 1 }), onError });
  await isolated.addPlayer("first");
  await isolated.addPlayer("second");
  peers().slice(-2).forEach(peer => { peer.channel.readyState = "open"; });
  readyAllGuests(peers().length - 2);
  const channels = mockChannels();
  channels[channels.length - 2].send.mockImplementationOnce(() => { throw new Error("send failed"); });
  isolated.start();
  isolated.finishTurn();
  expect(onError).toHaveBeenCalledWith(new Error("send failed"));
  expect(channels[channels.length - 1].send).toHaveBeenCalledWith(expect.stringContaining('"type":"TURN_RESULT"'));
  isolated.close();
});

test("resolver failures allow the host to retry the turn", async () => {
  const onError = jest.fn();
  const resolveTurn = jest.fn()
    .mockImplementationOnce(() => { throw new Error("temporary resolver failure"); })
    .mockImplementationOnce(state => ({ turn: state.turn + 1 }));
  const session = createHostSession({ hostPlayerId: "host", initialState: { turn: 0 }, resolveTurn, onError });
  await session.addPlayer("guest");
  peers()[0].channel.readyState = "open";
  readyAllGuests();
  session.start();
  expect(() => session.submitHostAction(0, { type: "SUPPORT" })).not.toThrow();
  mockChannels()[0].emit("message", { data: JSON.stringify({ type: "SUBMIT_ACTION", turn: 0, action: { type: "SUPPORT" } }) });
  expect(resolveTurn).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith(new Error("temporary resolver failure"));
  expect(session.state.turn).toBe(0);
  expect(() => session.finishTurn()).not.toThrow();
  expect(session.state.turn).toBe(1);
  session.close();
});
