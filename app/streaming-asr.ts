export function streamingAsrSupported(){
  if(typeof window==="undefined")return false;
  const browserWindow=window as typeof window&{webkitAudioContext?:typeof AudioContext};
  return window.isSecureContext
    && Boolean(navigator.mediaDevices?.getUserMedia)
    && Boolean(window.AudioContext||browserWindow.webkitAudioContext)
    && typeof WebSocket!=="undefined";
}

function pcm16(input:Float32Array,inputRate:number){
  const outputRate=16_000;
  const ratio=inputRate/outputRate;
  const outputLength=ratio>1?Math.floor(input.length/ratio):input.length;
  const output=new DataView(new ArrayBuffer(outputLength*2));
  for(let index=0;index<outputLength;index++){
    let sample=0;
    if(ratio>1){
      const start=Math.floor(index*ratio);
      const end=Math.min(Math.floor((index+1)*ratio),input.length);
      for(let cursor=start;cursor<end;cursor++)sample+=input[cursor];
      sample/=Math.max(1,end-start);
    }else sample=input[index]||0;
    const normalized=Math.max(-1,Math.min(1,sample));
    output.setInt16(index*2,normalized<0?normalized*0x8000:normalized*0x7fff,true);
  }
  return output.buffer;
}

type Handlers={
  onPartial:(text:string)=>void;
  onFinal:(text:string)=>void;
  onError:(message:string)=>void;
};

export class StreamingAsr{
  private context:AudioContext|null=null;
  private stream:MediaStream|null=null;
  private source:MediaStreamAudioSourceNode|null=null;
  private processor:ScriptProcessorNode|null=null;
  private socket:WebSocket|null=null;
  private inputRate=44_100;
  private pending:ArrayBuffer[]=[];
  private sending=false;
  private stopRequested=false;
  private settled=false;
  private epoch=0;

  async start(handlers:Handlers){
    const session=++this.epoch;
    this.pending=[];
    this.stopRequested=false;
    this.settled=false;
    const browserWindow=window as typeof window&{webkitAudioContext?:typeof AudioContext};
    const AudioContextConstructor=window.AudioContext||browserWindow.webkitAudioContext;
    if(!AudioContextConstructor)throw new Error("unsupported_audio_context");
    this.context=new AudioContextConstructor();
    await this.context.resume();
    this.inputRate=this.context.sampleRate;
    this.processor=this.context.createScriptProcessor(4096,1,1);
    this.processor.onaudioprocess=(event)=>{
      if(!this.sending)return;
      const chunk=pcm16(event.inputBuffer.getChannelData(0),this.inputRate);
      if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(chunk);
      else{
        this.pending.push(chunk);
        if(this.pending.length>80)this.pending.shift();
      }
    };
    this.processor.connect(this.context.destination);
    this.stream=await navigator.mediaDevices.getUserMedia({
      audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},
    });
    if(session!==this.epoch){
      await this.release();
      return;
    }
    this.source=this.context.createMediaStreamSource(this.stream);
    this.source.connect(this.processor);
    this.sending=true;

    const protocol=window.location.protocol==="https:"?"wss:":"ws:";
    const socket=new WebSocket(`${protocol}//${window.location.host}/api/asr`);
    socket.binaryType="arraybuffer";
    this.socket=socket;
    socket.onopen=()=>{
      if(session!==this.epoch)return;
      for(const chunk of this.pending)socket.send(chunk);
      this.pending=[];
      if(this.stopRequested)socket.send(JSON.stringify({action:"stop"}));
    };
    socket.onmessage=(event)=>{
      if(session!==this.epoch)return;
      let message:{type?:string;text?:string;message?:string};
      try{message=JSON.parse(typeof event.data==="string"?event.data:"");}catch{return;}
      if(message.type==="partial")handlers.onPartial(message.text||"");
      else if(message.type==="final"){
        this.settled=true;
        handlers.onFinal(message.text||"");
        void this.release();
      }else if(message.type==="error"){
        this.settled=true;
        handlers.onError(message.message||"语音识别失败，请重试。");
        void this.release();
      }
    };
    socket.onerror=()=>{
      if(session!==this.epoch||this.settled)return;
      this.settled=true;
      handlers.onError("语音识别连接失败，请检查网络后重试。");
      void this.release();
    };
    socket.onclose=()=>{
      if(session!==this.epoch||this.settled)return;
      this.settled=true;
      handlers.onError("语音识别连接已中断，请重试。");
      void this.release();
    };
  }

  stop(){
    this.sending=false;
    this.stopRequested=true;
    this.releaseMicrophone();
    if(this.socket?.readyState===WebSocket.OPEN){
      this.socket.send(JSON.stringify({action:"stop"}));
    }
  }

  cancel(){
    this.epoch+=1;
    this.settled=true;
    this.sending=false;
    try{this.socket?.close();}catch{}
    void this.release();
  }

  private releaseMicrophone(){
    try{this.source?.disconnect();}catch{}
    this.stream?.getTracks().forEach((track)=>track.stop());
    this.source=null;
    this.stream=null;
  }

  private async release(){
    this.sending=false;
    this.releaseMicrophone();
    try{this.processor?.disconnect();}catch{}
    try{this.socket?.close();}catch{}
    await this.context?.close().catch(()=>{});
    this.processor=null;
    this.socket=null;
    this.context=null;
    this.pending=[];
  }
}
