import Homey from 'homey';
import PairSession from "homey/lib/PairSession";

import net from 'net';
import {SystemairSaveConnectApi} from "./systemair_saveconnect_api";

module.exports = class SystemairIAMModbusDriver extends Homey.Driver {

  async onInit() {
    this.log('SystemairSaveConnectDriver has been initialized');
  }

  onPair(session: PairSession): void {

    let devices: any[] = [];

    session.setHandler('ip_address_entered', async (data) => {
      this.log('onPair: ip_address_entered:', data);
      if (!net.isIP(data.ipaddress)) {
        throw new Error(this.homey.__('pair.valid_ip_address'));
      }

      const api = new SystemairSaveConnectApi({
        homey: this.homey,
        logger: this.log,
      });
      await api.checkConnection(data.ipaddress);

      // Each unit needs its own device id, otherwise Homey treats a second
      // unit as already paired ("no new device found"). Devices paired before
      // this change keep their old id 'x.x.x.x'.
      devices = [{
        name: `Systemair Save Connect (${data.ipaddress})`,
        data: {
          id: `saveconnect-${data.ipaddress}`,
        },
        settings: {
          IP_Address: data.ipaddress
        }
      }];

      // @ts-ignore
      await session.showView('list_devices');
    });

    session.setHandler("list_devices", async () => {
      return devices;
    });

  }

};
