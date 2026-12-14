import assert from 'node:assert/strict';

const SystemairIAMApi = require('../drivers/SystemairIAM/systemair_iam_api');

// A JWT with the given issued-at time (seconds). Only the payload matters to jwtDecode.
function makeToken(iat: number): string {
    const encode = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    return `${encode({alg: 'HS256', typ: 'JWT'})}.${encode({iat})}.signature`;
}

function makeDevice(store: Record<string, any>) {
    const calls: string[] = [];
    return {
        calls,
        getStoreValue: (key: string) => store[key],
        setStoreValue: async (key: string, value: any) => {
            store[key] = value;
            calls.push(`setStoreValue:${key}`);
        },
        getAvailable: () => true,
        setAvailable: async () => calls.push('setAvailable'),
        setUnavailable: async () => calls.push('setUnavailable'),
    };
}

describe('SystemairIAMApi token refresh', function () {
    it('keeps a token issued less than a day ago', async function () {
        const logs: any[] = [];
        const device = makeDevice({token: makeToken(Math.floor(Date.now() / 1000) - 3600)});
        const api = new SystemairIAMApi({device, homey: {__: (k: string) => k}, logger: (...args: any[]) => logs.push(args)});
        api.loginPortal = async () => assert.fail('should not log in again');

        await api._refreshToken();

        assert.deepEqual(device.calls, []);
        assert.equal(logs.find(l => l[0] === 'Token refresh failed'), undefined);
    });

    it('logs in again when the token is more than a day old', async function () {
        const logs: any[] = [];
        const store: Record<string, any> = {
            token: makeToken(Math.floor(Date.now() / 1000) - 2 * 86400),
            username: 'user',
            password: 'pass',
        };
        const device = makeDevice(store);
        const api = new SystemairIAMApi({device, homey: {__: (k: string) => k}, logger: (...args: any[]) => logs.push(args)});
        api.loginPortal = async (username: string, password: string) => `new-token-${username}-${password}`;

        await api._refreshToken();

        assert.equal(logs.find(l => l[0] === 'Token refresh failed'), undefined);
        assert.equal(store.token, 'new-token-user-pass');
    });

    it('runs commands through the p-queue command queue', async function () {
        const api = new SystemairIAMApi({homey: {}, logger: () => undefined});
        assert.equal(await api._commandQueue.add(async () => 42), 42);
    });
});
