const phrases={
  city:[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,69]],
  garden:[[65,69,72,76],[62,65,69,72],[58,62,65,69],[60,64,67,74]],
  coast:[[62,66,69,73],[59,62,66,69],[55,59,62,66],[57,61,64,71]],
};

export function makeMusic(context) {
  let timer;
  let gain;
  let index=0;
  let next=0;
  let district='city';

  function note(midi,when,duration,volume,type) {
    const voice=context.createOscillator(), envelope=context.createGain();
    voice.type=type;
    voice.frequency.setValueAtTime(440*2**((midi-69)/12),when);
    envelope.gain.setValueAtTime(.001,when);
    envelope.gain.exponentialRampToValueAtTime(volume,when+.12);
    envelope.gain.exponentialRampToValueAtTime(.001,when+duration);
    voice.connect(envelope).connect(gain);
    voice.start(when);
    voice.stop(when+duration+.05);
  }

  function phrase() {
    if (context.state!=='running') return;
    if (next<context.currentTime+.1) next=context.currentTime+.15;
    if (next>context.currentTime+1.7) return;
    const progression=phrases[district];
    const chord=progression[index%progression.length];
    const pattern=index%2===0?[0,2,1,3,2,1]:[0,1,3,2,1];
    note(chord[0]-12,next,3.9,.13,'sine');
    note(chord[2]-12,next+.2,3.3,.065,'sine');
    pattern.forEach((slot,i)=>note(chord[slot]+(i===3?12:0),next+.32+i*.66,1.8,.12-i*.01,'sine'));
    index++;
    next+=4.45;
  }

  return {
    set(active,id) {
      district=id;
      if (active && !timer) {
        gain=context.createGain();
        gain.gain.value=.21;
        gain.connect(context.destination);
        next=context.currentTime+.15;
        phrase();
        timer=setInterval(phrase,600);
      } else if (!active && timer) {
        clearInterval(timer);
        timer=null;
        const previous=gain;
        previous.gain.setTargetAtTime(0,context.currentTime,.15);
        setTimeout(()=>previous.disconnect(),1000);
      }
    },
  };
}
