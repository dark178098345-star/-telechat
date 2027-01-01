const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://sound.test/', r => r.fulfill({contentType:'text/html',
      body:'<div class="setting-row"><input id="sound-toggle" type="checkbox" checked></div>'}));
    await page.goto('https://sound.test/');
    await page.evaluate(() => {
      window.AudioContext = function () {
        return window.render = new OfflineAudioContext(1, 24000 * 4, 24000);
      };
    });
    for(const path of ['sound-studio-v53.css']) await page.addStyleTag({path});
    for(const path of ['sound-studio-v53.js','chat-preferences-model-v181.js']) await page.addScriptTag({path});
    for(const width of [320, 390, 1280]){
      await page.setViewportSize({width,height:800});
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    }
    const levels = await page.evaluate(async () => {
      const levels = [];
      let starts = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        starts++;
        return start.apply(this, args);
      };
      for(const select of document.querySelectorAll('[data-sound-category-v53]')){
        const category = select.dataset.soundCategoryV53;
        for(const option of select.options){
          const previous = window.render;
          starts = 0;
          select.value = option.value;
          select.dispatchEvent(new Event('change',{bubbles:true}));
          if(category==='send' && starts!==(option.value==='none'?0:1))
            throw Error('Unexpected send tone count: '+select.value+' '+starts);
          if(category==='incoming' && exstraChatPreferencesModelV181.clean({sound:select.value}).sound!==select.value)
            throw Error('Chat sound not selectable: '+select.value);
          if(option.value==='none'){
            if(window.render!==previous)throw Error('Mute allocated audio');
            continue;
          }
          const data = (await render.startRendering()).getChannelData(0);
          let peak=0,last=0;
          for(let i=0;i<data.length;i++){
            peak=Math.max(peak,Math.abs(data[i]));
            if(Math.abs(data[i])>.0002)last=i;
          }
          const ms = last/24;
          if(category==='call' && ms>=telechatRingPeriodV53())throw Error('Overlapping calls: '+select.value);
          levels.push({category,id:select.value,peak,ms});
        }
      }
      const select=document.querySelector('[data-sound-category-v53=call]');
      select.value='dawn';
      select.dispatchEvent(new Event('change',{bubbles:true}));
      telechatStopSoundV53('preview');
      telechatPlaySoundV53('call');
      telechatStopSoundV53('call');
      const tail = (await render.startRendering()).getChannelData(0).subarray(1200);
      if(tail.some(x=>x!==0))throw Error('Future notes survived stop');
      return levels;
    });
    assert.equal(levels.length,27);
    for (const item of levels) assert(item.peak>.012 && item.peak<.15 && item.ms>45,JSON.stringify(item));
    assert.deepEqual(errors,[]);
    console.log('PASS: 27 sounds, mute, chat overrides, ring intervals and stop. Peak range:',
      Math.min(...levels.map(x=>x.peak)),Math.max(...levels.map(x=>x.peak)));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
