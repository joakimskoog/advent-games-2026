const midiHz = m => 440 * 2 ** ((m - 69) / 12);

const carols = {
  'Silent Night': { meter: 3, chords: 'CCCCGGCCFFCCFFCCGGCCCGC', bars: [
    [[67,1.5],[69,.5],[67,1]], [[64,3]], [[67,1.5],[69,.5],[67,1]], [[64,3]],
    [[74,2],[74,1]], [[71,3]], [[72,2],[72,1]], [[67,3]],
    [[69,2],[69,1]], [[72,1.5],[71,.5],[69,1]], [[67,1.5],[69,.5],[67,1]], [[64,3]],
    [[69,2],[69,1]], [[72,1.5],[71,.5],[69,1]], [[67,1.5],[69,.5],[67,1]], [[64,3]],
    [[74,2],[74,1]], [[77,1.5],[74,.5],[71,1]], [[72,3]], [[76,3]],
    [[72,1],[67,1],[64,1]], [[67,1.5],[65,.5],[62,1]], [[60,3]]
  ] },
  'Jingle Bells': { meter: 4, chords: 'CCCCFFCGCCCCFFGC', bars: [
    [[64,1],[64,1],[64,2]], [[64,1],[64,1],[64,2]], [[64,1],[67,1],[60,1.5],[62,.5]], [[64,4]],
    [[65,1],[65,1],[65,1.5],[65,.5]], [[65,1],[64,1],[64,1],[64,.5],[64,.5]], [[64,1],[62,1],[62,1],[64,1]], [[62,2],[67,2]],
    [[64,1],[64,1],[64,2]], [[64,1],[64,1],[64,2]], [[64,1],[67,1],[60,1.5],[62,.5]], [[64,4]],
    [[65,1],[65,1],[65,1.5],[65,.5]], [[65,1],[64,1],[64,1],[64,.5],[64,.5]], [[67,1],[67,1],[65,1],[62,1]], [[60,4]]
  ] },
  'Deck the Halls': { meter: 4, chords: 'CCGCCCGCGCGCCCGC', bars: [
    [[67,1.5],[65,.5],[64,1],[62,1]], [[60,1],[62,1],[64,1],[60,1]], [[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5]], [[60,1],[59,1],[60,2]],
    [[67,1.5],[65,.5],[64,1],[62,1]], [[60,1],[62,1],[64,1],[60,1]], [[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5]], [[60,1],[59,1],[60,2]],
    [[62,1.5],[64,.5],[65,1],[62,1]], [[64,1.5],[65,.5],[67,1],[62,1]], [[64,.5],[66,.5],[67,1],[69,.5],[71,.5],[72,1]], [[71,1],[69,1],[67,2]],
    [[67,1.5],[65,.5],[64,1],[62,1]], [[60,1],[62,1],[64,1],[60,1]], [[69,.5],[69,.5],[69,.5],[69,.5],[67,1.5],[65,.5]], [[64,1],[62,1],[60,2]]
  ] }
};

function carolPlaylist() {
  const voicings = { C: [48, 55, 60, 64, 71], F: [41, 53, 57, 60, 64], G: [43, 53, 55, 59, 65] };
  return [
    ['keys', 66, 'Silent Night'],
    ['box', 67, 'Jingle Bells'],
    ['brush', 82, 'Deck the Halls']
  ].map(([style, tempo, title]) => {
    const notes = [];
    const note = (voice, midi, at, dur, gain) => notes.push({ voice, midi, at, dur, gain });
    const { meter, chords, bars } = carols[title];
    bars.forEach((bar, i) => {
      const at = i * meter, [root, ...tones] = voicings[chords[i]];
      let offset = 0;
      for (const [midi, dur] of bar) {
        const swing = style === 'brush' && offset % 1 === .5 ? .15 : 0;
        note(style === 'box' ? 'box' : 'keys', midi + (style === 'box' ? 12 : 0), at + offset + swing, dur, .48);
        offset += dur;
      }
      if (style === 'box') {
        for (let beat = 0; beat < meter; beat++) note('box', tones[beat % 3], at + beat, .78, .14);
      } else {
        note('bass', root, at, 1.75, .23);
        if (style === 'brush') {
          note('bass', root + 7, at + 2, .9, .16);
          note('brush', 0, at + 1, .24, .13);
          if (meter === 4) note('brush', 0, at + 3, .27, .15);
        }
        for (let j = 0; j < (style === 'brush' ? 4 : 3); j++) {
          note('keys', tones[j], at + (style === 'brush' ? .65 : .31) + j * .17, 1.35, .10);
        }
      }
    });
    return { title, notes: notes.sort((a, b) => a.at - b.at), beat: 60 / tempo, beats: bars.length * meter };
  });
}

function carolPlayer(ctx, noise, output = ctx.destination) {
  const playlist = carolPlaylist(), bus = ctx.createGain(), tone = ctx.createBiquadFilter();
  let duration = 0;
  const events = playlist.flatMap(track => {
    track.start = duration;
    duration += track.beats * track.beat;
    return track.notes.map(note => ({ note, at: track.start + note.at * track.beat, beat: track.beat }));
  });
  tone.type = 'lowpass'; tone.frequency.value = 2850;
  bus.gain.value = 0; bus.connect(tone); tone.connect(output);
  const analyser = PLOW_DEV ? ctx.createAnalyser() : null;
  if (analyser) { analyser.fftSize = 512; tone.connect(analyser); }
  const signal = analyser && new Float32Array(analyser.fftSize);
  let start, cycle = 0, cursor = 0, played = 0, volume = 0, title = '';
  function envelope(to, at, attack, end, peak) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    gain.connect(to);
    return gain;
  }
  function rustle(to, at, dur, peak, hz) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = hz; filter.Q.value = .75;
    src.buffer = noise; src.connect(filter); filter.connect(envelope(to, at, .016, at + dur, peak));
    src.start(at); src.stop(at + dur);
  }
  function play(n, at, beat) {
    if (n.voice === 'brush') { rustle(bus, at, n.dur, n.gain * .56, 1260); return; }
    const box = n.voice === 'box', bass = n.voice === 'bass';
    const decay = Math.min(box ? 1.65 : bass ? 1.2 : 2.15, n.dur * beat + (box ? .62 : .38));
    const partials = box ? [[1, .77], [2.76, .14], [5.4, .05]] : bass ? [[1, 1], [2, .21]] : [[1, .86], [2.003, .23], [3.01, .08]];
    for (const [ratio, level] of partials) {
      const end = at + decay / (1 + (ratio - 1) * .46), osc = ctx.createOscillator();
      osc.frequency.value = midiHz(n.midi) * ratio;
      osc.connect(envelope(bus, at, bass ? .019 : .009, end, n.gain * level));
      osc.start(at); osc.stop(end);
    }
  }
  return {
    tick(audible, festive = false) {
      const now = ctx.currentTime;
      const target = audible ? festive ? .095 : .042 : 0;
      if (target !== volume) { volume = target; bus.gain.setTargetAtTime(volume, now, festive ? .45 : .055); }
      if (ctx.state !== 'running') return title;
      if (audible) start ??= now + .04;
      if (start === undefined) return title;
      const elapsed = now - start;
      const currentCycle = Math.floor(Math.max(0, elapsed) / duration);
      const position = elapsed - currentCycle * duration;
      title = position >= 0 ? playlist.findLast(track => track.start <= position).title : '';
      if (!audible) return title;
      if (cycle < currentCycle) { cycle = currentCycle; cursor = 0; }
      while (true) {
        if (cursor === events.length) { cursor = 0; cycle++; }
        const event = events[cursor], at = start + cycle * duration + event.at;
        if (at > now + .35) break;
        if (at >= now - .04) { play(event.note, Math.max(now, at), event.beat); played++; }
        cursor++;
      }
      return title;
    },
    get state() {
      if (signal) analyser.getFloatTimeDomainData(signal);
      return { title, active: ctx.state === 'running' && volume > 0, notes: played,
        level: signal ? Math.sqrt(signal.reduce((sum, x) => sum + x * x, 0) / signal.length) : 0 };
    }
  };
}
