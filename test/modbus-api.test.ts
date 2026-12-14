import assert from 'node:assert/strict';
import ModbusTCPResponse from 'jsmodbus/dist/tcp-response';
import {SystemairIAMApi} from '../drivers/SystemairIAMModbus/systemair_modbus_api';

// A Modbus TCP "read holding registers" answer (function code 3) with one 16-bit register value.
function readHoldingRegisterResponse(value: number) {
    const payload = Buffer.alloc(11);
    payload.writeUInt16BE(1, 0); // transaction id
    payload.writeUInt16BE(0, 2); // protocol
    payload.writeUInt16BE(5, 4); // length: unit id + function code + byte count + 2 bytes
    payload.writeUInt8(1, 6); // unit id
    payload.writeUInt8(3, 7); // function code
    payload.writeUInt8(2, 8); // byte count
    payload.writeInt16BE(value, 9);
    const response = ModbusTCPResponse.fromBuffer(payload);
    assert.ok(response, 'jsmodbus should parse the response');
    return {metrics: {transferTime: 1, waitTime: 0}, response};
}

describe('SystemairIAMApi (Modbus) result parsing', function () {
    const api = new SystemairIAMApi({homey: {}, logger: () => undefined});

    it('scales a register value', function () {
        const matched = api.matchResults(
            [{register: 12102, short: 'temp', scaleFactor: 10}],
            [readHoldingRegisterResponse(215)],
        );
        assert.equal(matched[0].value, 21.5);
    });

    it('reads negative temperatures', function () {
        const matched = api.matchResults(
            [{register: 12102, short: 'temp', scaleFactor: 10}],
            [readHoldingRegisterResponse(-52)],
        );
        assert.equal(matched[0].value, -5.2);
    });

    it('reads boolean registers', function () {
        const matched = api.matchResults(
            [{register: 1, short: 'on', boolean: true}, {register: 2, short: 'off', boolean: true}],
            [readHoldingRegisterResponse(1), readHoldingRegisterResponse(0)],
        );
        assert.deepEqual(matched.map(m => m.value), [true, false]);
    });

    it('runs commands through the p-queue command queue', async function () {
        assert.equal(await api._commandQueue.add(async () => 'ok'), 'ok');
    });
});
