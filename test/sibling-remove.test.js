/**
 * REMOVE structure events in proxy mode (CDP-6556)
 *
 * Every connection lists all applications of the system: the tunnel to a sibling also lists the
 * page's own application. When the sibling loses its own link to that application, the tunnel
 * sends REMOVE for it. That must not make the application unavailable while the page's own
 * connection to it is fine. REMOVE from the primary connection (the proxy) and from the
 * connection that owns an application still do.
 */

global.WebSocket = require('ws');
const studio = require('../index');
const fakeData = require('./fakeData');

const {
  ContainerType,
  CDPNodeType,
  ServiceMessageKind,
  createHelloMessage,
  createSystemStructureResponse,
  createServicesNotification,
  createStudioApiServiceInfo,
  createServiceMessage,
  createMockWebSocketFactory
} = fakeData;

const LOCAL = { name: 'LocalApp', nodeId: 100, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION };
const REMOTE = { name: 'RemoteApp', nodeId: 200, isLocal: false, nodeType: CDPNodeType.CDP_APPLICATION,
                 serverAddr: '192.168.1.100', serverPort: 7689 };
// the same applications as the sibling's tunnel sees them: the sibling is its own local application
const TUNNEL_LOCAL = { ...LOCAL, nodeId: 300, isLocal: false, serverAddr: '127.0.0.1', serverPort: 7689 };
const TUNNEL_REMOTE = { ...REMOTE, nodeId: 400, isLocal: true, serverAddr: undefined, serverPort: undefined };

describe('REMOVE structure events in proxy mode', () => {
  let originalWebSocket;
  let instances;

  beforeEach(() => {
    jest.useFakeTimers();
    originalWebSocket = global.WebSocket;
    const factory = createMockWebSocketFactory();
    instances = factory.instances;
    global.WebSocket = factory.MockWebSocket;
  });

  afterEach(() => {
    jest.useRealTimers();
    global.WebSocket = originalWebSocket;
  });

  // A client connected to LocalApp, with a tunnel to its sibling RemoteApp. Returns the client, the
  // primary socket, a function that sends a system structure on the tunnel, and the structure
  // events seen so far.
  async function connectWithSibling() {
    const client = new studio.api.Client('ws://127.0.0.1:7689', {
      credentialsRequested: () => Promise.resolve({ Username: 'user', Password: 'pass' })
    }, false);
    const rootPromise = client.root();
    await jest.advanceTimersByTimeAsync(10);
    const ws = instances[0];
    ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createServicesNotification([
      createStudioApiServiceInfo(1, 'RemoteApp', '192.168.1.100', '7689')
    ]));
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createSystemStructureResponse('TestSystem', [LOCAL, REMOTE]));
    await jest.advanceTimersByTimeAsync(10);
    const root = await rootPromise;

    const events = [];
    root.subscribeToStructure((appName, change) => events.push([appName, change]));

    const connect = ws.getAllSentContainers()
      .filter(c => c.messageType === ContainerType.eServiceMessage && c.serviceMessage)
      .flatMap(c => c.serviceMessage)
      .find(m => m.kind === ServiceMessageKind.eConnect);
    expect(connect).toBeDefined();
    const serviceId = Number(connect.serviceId);
    const instanceId = Number(connect.instanceId);
    const sendOnTunnel = payload =>
      ws.simulateMessage(createServiceMessage(serviceId, instanceId, ServiceMessageKind.eData, payload));

    ws.simulateMessage(createServiceMessage(serviceId, instanceId, ServiceMessageKind.eConnected));
    sendOnTunnel(createHelloMessage({ compatVersion: 4, systemName: 'TestSystem' }));
    sendOnTunnel(createSystemStructureResponse('TestSystem', [TUNNEL_REMOTE, TUNNEL_LOCAL]));
    await jest.advanceTimersByTimeAsync(10);
    expect(events).toContainEqual(['RemoteApp', studio.api.structure.ADD]);

    return { client, ws, sendOnTunnel, events };
  }

  test("a tunnel's REMOVE of the page's own application leaves it available", async () => {
    const { client, sendOnTunnel, events } = await connectWithSibling();

    // the sibling lost its link to LocalApp; the page's connection to LocalApp is fine
    sendOnTunnel(createSystemStructureResponse('TestSystem', [TUNNEL_REMOTE]));
    await jest.advanceTimersByTimeAsync(10);

    expect(events).not.toContainEqual(['LocalApp', studio.api.structure.DISCONNECT]);
    await expect(client.find('LocalApp', { timeout: 0 })).resolves.toBeDefined();
  });

  test('REMOVE from the primary connection still makes a sibling unavailable', async () => {
    const { ws, events } = await connectWithSibling();

    ws.simulateMessage(createSystemStructureResponse('TestSystem', [LOCAL]));
    await jest.advanceTimersByTimeAsync(10);

    expect(events).toContainEqual(['RemoteApp', studio.api.structure.DISCONNECT]);
  });

  test("REMOVE from the tunnel of the application that owns it still makes it unavailable", async () => {
    const { client, sendOnTunnel, events } = await connectWithSibling();

    sendOnTunnel(createSystemStructureResponse('TestSystem', [TUNNEL_LOCAL]));
    await jest.advanceTimersByTimeAsync(10);

    expect(events).toContainEqual(['RemoteApp', studio.api.structure.DISCONNECT]);
    await expect(client.find('RemoteApp', { timeout: 0 })).rejects.toBeDefined();
  });
});
