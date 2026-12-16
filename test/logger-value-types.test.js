/*global WebSocket*/
global.WebSocket = require('ws');
const protobuf = require('protobufjs');
const studio = require('../index');
const cdplogger = studio.logger;

// the logger's own protocol, to send the client real encoded messages: a decoded message gives an
// unset field its default, unlike the plain objects of the other tests
const root = protobuf.parse(require('../logger/variant.proto.js')).root;
protobuf.parse(require('../logger/database.proto.js'), root);
protobuf.parse(require('../logger/container.proto.js'), root);
const Container = root.DBMessaging.Protobuf.Container;
const Type = root.ICD.Protobuf.CDPValueType;

const NODES = [
  { name: 'Double', type: Type.eDOUBLE, field: 'dValue', value: 1.5 },
  { name: 'Float', type: Type.eFLOAT, field: 'fValue', value: 2.5 },
  { name: 'UInt64', type: Type.eUINT64, field: 'ui64Value', value: 64 },
  { name: 'Int64', type: Type.eINT64, field: 'i64Value', value: -64 },
  { name: 'UInt', type: Type.eUINT, field: 'uiValue', value: 32 },
  { name: 'Int', type: Type.eINT, field: 'iValue', value: -32 },
  { name: 'UShort', type: Type.eUSHORT, field: 'usValue', value: 16 },
  { name: 'Short', type: Type.eSHORT, field: 'sValue', value: -16 },
  { name: 'UChar', type: Type.eUCHAR, field: 'ucValue', value: 8 },
  { name: 'Char', type: Type.eCHAR, field: 'cValue', value: -8 },
  { name: 'Bool', type: Type.eBOOL, field: 'bValue', value: true },
  { name: 'String', type: Type.eSTRING, field: 'strValue', value: 'text' }
];

function send(client, message) {
  const bytes = Container.encode(Container.fromObject(message)).finish();
  client._handleMessage(null, bytes);
}

function variant(node, value) {
  return { [node.field]: value };
}

// plain numbers, whether protobufjs decodes 64-bit integers as Long or as numbers
function plain(value) {
  return value !== null && typeof value === 'object' ? value.toNumber() : value;
}

describe('logged values of every type', () => {
  let client;
  beforeEach(() => {
    cdplogger.Client.prototype._connect = function(url) {
      return { _url: url, close: jest.fn(), send: jest.fn() };
    };
    client = new cdplogger.Client('127.0.0.1:17000', true);
    client.setEnableTimeSync(false);
    client.isOpen = true;
    client.reqId = 0;
  });

  // answers the logged nodes request with NODES, as the CDPLogger does
  function loggedNodes() {
    const nodes = client.requestLoggedNodes();
    send(client, {
      messageType: Container.Type.eSignalInfoResponse,
      signalInfoResponse: {
        requestId: 1,
        name: NODES.map(node => node.name),
        id: NODES.map((node, index) => index),
        type: NODES.map(node => node.type),
        path: NODES.map(node => 'App.' + node.name)
      }
    });
    return nodes;
  }

  function dataPoints(rows) {
    const points = client.requestDataPoints(NODES.map(node => node.name), 100, 200, 0, 0);
    send(client, {
      messageType: Container.Type.eSignalDataResponse,
      signalDataResponse: {
        requestId: 2,
        criterion: rows.map((row, index) => 100 + index),
        row: rows
      }
    });
    return points;
  }

  test('reads a value of each type', async () => {
    await loggedNodes();
    const points = await dataPoints([{
      signalId: NODES.map((node, index) => index),
      minValues: [],
      maxValues: [],
      lastValues: NODES.map(node => variant(node, node.value))
    }]);
    NODES.forEach(node => {
      const value = points[0].value[node.name];
      expect([node.name, plain(value.min), plain(value.max), plain(value.last)])
        .toEqual([node.name, node.value, node.value, node.value]);
    });
  });

  test('reads a zero or false value as such', async () => {
    await loggedNodes();
    const zero = node => node.type === Type.eBOOL ? false : node.type === Type.eSTRING ? '' : 0;
    const points = await dataPoints([{
      signalId: NODES.map((node, index) => index),
      minValues: [],
      maxValues: [],
      lastValues: NODES.map(node => variant(node, zero(node)))
    }]);
    NODES.forEach(node => {
      expect([node.name, plain(points[0].value[node.name].last)]).toEqual([node.name, zero(node)]);
    });
  });

  test('gives null for a node with no value, as after its application stopped', async () => {
    await loggedNodes();
    const points = await dataPoints([{
      signalId: NODES.map((node, index) => index),
      minValues: NODES.map(node => variant(node, node.value)),
      maxValues: NODES.map(node => variant(node, node.value)),
      lastValues: NODES.map(() => ({}))
    }]);
    NODES.forEach(node => {
      const value = points[0].value[node.name];
      expect([node.name, plain(value.min), value.last]).toEqual([node.name, node.value, null]);
    });
  });

  test('reads each value with the type it was logged with, not its node\'s type', async () => {
    await loggedNodes();
    // the Int node's type changed to double: older rows hold ints, newer ones doubles
    const intIndex = NODES.findIndex(node => node.name === 'Int');
    const points = await dataPoints([
      { signalId: [intIndex], minValues: [], maxValues: [], lastValues: [{ iValue: 3 }] },
      { signalId: [intIndex], minValues: [], maxValues: [], lastValues: [{ dValue: 3.5 }] }
    ]);
    expect(points.map(p => p.value['Int'].last)).toEqual([3, 3.5]);
  });
});
