import {assertChip} from './selection.js';

export class SerialSession {
  constructor({serial, makeTransport, makeLoader, md5, log = () => {}, progress = () => {}, onLost = () => {}}) {
    Object.assign(this,{serial,makeTransport,makeLoader,md5,log,progress,onLost});
    this.port=null;this.busy=false;this.reader=null;this.readTask=null;this.monitoring=false;this.lost=false;
    serial?.addEventListener?.('disconnect',event=>{if(event.target===this.port||event.port===this.port){this.lost=true;this.onLost();}});
  }
  get connected(){return !this.lost&&!!this.port?.readable;}
  async connect() {
    if(this.busy)throw Error('Wait for the current operation to finish.');
    const port=await this.serial.requestPort();
    try {await port.open({baudRate:115200});await port.setSignals({dataTerminalReady:false,requestToSend:false});this.port=port;this.lost=false;}
    catch(error){try{await port.close();}catch{}throw error;}
    this.log('Serial port connected. Choose firmware, then click Flash.');
  }
  async stopMonitor() {
    this.monitoring=false;
    if(this.reader)await this.reader.cancel().catch(()=>{});
    if(this.readTask)await this.readTask;
    this.readTask=null;
  }
  async monitor(baud,onData) {
    if(this.busy||!this.connected)throw Error('Connect an idle device first.');
    await this.stopMonitor();
    await this.port.close();await this.port.open({baudRate:baud});
    await this.port.setSignals({dataTerminalReady:false,requestToSend:false});
    this.monitoring=true;const decoder=new TextDecoder();
    this.readTask=(async()=>{
      try {
        this.reader=this.port.readable.getReader();
        while(this.monitoring){const {value,done}=await this.reader.read();if(done)break;if(value)onData(decoder.decode(value,{stream:true}));}
      }catch(error){if(this.monitoring)this.log('Serial monitor stopped: '+error.message);}
      finally{this.reader?.releaseLock();this.reader=null;this.monitoring=false;}
    })();
  }
  async send(line) {
    if(this.busy||!this.connected)throw Error('Connect an idle device first.');
    const writer=this.port.writable.getWriter();
    try{await writer.write(new TextEncoder().encode(line+'\n'));}finally{writer.releaseLock();}
  }
  async disconnect() {
    if(this.busy)throw Error('Wait for flashing to finish before disconnecting.');
    await this.stopMonitor();const port=this.port;this.port=null;
    if(port?.readable)await port.close();
    this.log('Device disconnected.');
  }
  async flash({bytes,offset,chip,baud,eraseAll,flashSize='16MB'}) {
    if(this.busy||!this.connected)throw Error('Connect an idle device first.');
    if(!(bytes instanceof Uint8Array)||!bytes.length||offset!==0)throw Error('A verified merged image at offset 0 is required.');
    this.busy=true;let transport,verified=false,reset=false,restored=false;
    try {
      await this.stopMonitor();await this.port.close();
      transport=this.makeTransport(this.port);
      const loader=this.makeLoader({transport,baudrate:baud,terminal:{clean(){},writeLine:s=>this.log(s),write:s=>this.log(s)},debugLogging:false});
      await loader.main();assertChip(loader.chip?.CHIP_NAME,chip);
      const size=await loader.detectFlashSize();
      if(size!==flashSize)throw Error(`Detected flash is ${size}; this firmware requires ${flashSize}. No flash was erased or written.`);
      this.log(chip+' / '+flashSize+' flash confirmed.');
      this.progress(0,eraseAll?'Erasing flash…':'Writing firmware…');
      await loader.writeFlash({fileArray:[{data:bytes,address:offset}],flashMode:'keep',flashFreq:'keep',flashSize:'keep',eraseAll,compress:true,calculateMD5Hash:this.md5,reportProgress:(_i,written,total)=>this.progress(total?Math.min(99,Math.round(written*100/total)):0,'Writing firmware…')});
      verified=true;this.progress(100,'Flash write verified');this.log('Flashing complete. Flash MD5 verification passed.');
      try{await loader.after('hard_reset');reset=true;}catch{this.log('Press RESET with BOOT released to start the application.');}
    } finally {
      if(transport){try{await transport.disconnect();}catch(error){this.log('Serial cleanup: '+error.message);}}
      try{
        if(this.lost)throw Error('Device disconnected');
        if(!this.port.readable)await this.port.open({baudRate:115200});
        await this.port.setSignals({dataTerminalReady:false,requestToSend:false});restored=true;
      }catch{this.port=null;this.log('Serial port is closed. Reconnect if needed.');}
      this.busy=false;
    }
    return {verified,reset,restored};
  }
}
