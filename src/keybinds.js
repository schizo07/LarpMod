// Bind physical controls to the input slots consumed by each game. Touch and
// gamepad actions already target those slots directly and bypass this layer.
window.LM.createBindings = function (store, modes) {
  'use strict';
  const $ = id => document.querySelector('#'+id);
  const dialog=$('bindings'), list=$('bind-list'), select=$('bind-mode'), note=$('bind-note');
  const special={
    bomb:[['Pull / throw bomb','Mouse0','KeyE','KeyK'],['Punch / escape','KeyF','KeyJ'],['Grab / throw','Mouse2','KeyL']],
    ph:[['Fire / copy prop','Mouse0'],['Copy prop','KeyE'],['Reload / lock rotation','KeyR'],['Switch weapon / random taunt','KeyF','Mouse2'],['Taunt wheel','KeyG'],['Place / detect decoy','KeyV']],
    slash:[['Strike / repair','Mouse0'],['Repair / rescue / gate / break pallet','KeyE'],['Ability','KeyQ'],['Torch / killer ability','KeyF','Mouse2'],['Survivor ability','KeyR'],['Bandage / locate hatch','KeyV']],
    mur:[['Shoot / stab','Mouse0'],['Throw knife','Mouse2','KeyF'],['Disguise','KeyE'],['Draw / hide knife','KeyR'],['Examine evidence / cut lights','KeyV']],
    gw:[['Shoot / use','Mouse0'],['Task / hideout','KeyE'],['Track next task','KeyQ'],['Question local / disguise together','KeyV']],
    dr:[['Attack / trap','Mouse0'],['Activate trap','KeyE']],
    dodge:[['Throw pie','Mouse0'],['Pick up pie','KeyE']],
    move:[['Hold to grip','Mouse0'],['Pick up / put down / help','KeyE'],['Throw / sell / buy','KeyF'],
      ['Rotate load / shove / swing bat','Mouse2'],['Pull closer / previous gear','WheelUp'],['Push away / next gear','WheelDown']],
    shuf:[['Card 1','KeyQ'],['Card 2','KeyE'],['Card 3','KeyR'],['Card 4','KeyF']],
    snow:[['Charge throw / drink','Mouse0'],['Scoop / lift','KeyE'],['Cancel throw','Mouse2','KeyF'],['Equip drink','Digit1']],
    brawl:[['Left arm','Mouse0'],['Right arm','Mouse2'],['Headbutt','KeyE','KeyF']],
    trash:[['Charge / launch','Mouse0'],['Previous prop','KeyQ'],['Next prop','KeyF','Mouse2']],
    hood:[['Use what you hold / fire the crane','Mouse0','KeyE'],['Previous prop on the crane','KeyQ'],['Next prop on the crane','KeyF','Mouse2']],
    missile:[['Free look / fire flak','Mouse0'],['Slow motion','Mouse2'],['Grapple hook / workshop: turn block','KeyR'],['Drag chute / air brake','KeyC'],['Snap nose to view','ControlLeft','ControlRight'],
      ['Engine power up / zoom','WheelUp'],['Engine power down','WheelDown'],['Flare','KeyF'],['Detonate','KeyE'],['Switch missile / gun','KeyQ'],['Workshop','KeyB'],['Upgrade shop','KeyU'],
      ['Workshop: mirror','KeyM'],['Workshop: undo','KeyZ'],['Workshop: remove block','KeyX','Delete'],['Workshop: test flight','KeyV']]
  };
  const names={Mouse0:'LMB',Mouse1:'MMB',Mouse2:'RMB',Mouse3:'Mouse 4',Mouse4:'Mouse 5',
    ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',ControlRight:'R Ctrl',WheelUp:'Wheel up',WheelDown:'Wheel down'};
  const label=k=>names[k]||k.replace(/^(Key|Digit)/,'');
  const layouts={}, maps={}, saved=store.get('lm-bindings-v1')||{};
  const valid=k=>typeof k==='string' && /^(Key[A-Z]|Digit[0-9]|Mouse[0-4]|Arrow(Up|Down|Left|Right)|Space|Tab|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|CapsLock|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|Numpad(Enter|[0-9]|Add|Subtract|Multiply|Divide|Decimal)|F[1-9]|F1[0-2]|WheelUp|WheelDown)$/.test(k);
  for(const mode of Object.keys(modes)){
    const rows=layouts[mode]=[...(special[mode]||[])];
    const count={ph:3,trash:3,dr:4,hood:4,shuf:9,missile:3}[mode]||0;
    for(let i=1;i<=count;i++)rows.push([{ph:'Weapon ',trash:'Prop ',dr:'Finale ',hood:'Inventory / crane slot ',shuf:'Person / trinket / wire ',missile:'Missile '}[mode]+i,'Digit'+i]);
    if(mode==='brawl')rows.push(['Zoom in','WheelUp'],['Zoom out','WheelDown']);
    if(mode==='ph'||mode==='trash'||mode==='hood')rows.push(['Cycle back','WheelUp'],['Cycle forward','WheelDown']);
    for(const [dir,key] of [['Forward','W'],['Left','A'],['Back','S'],['Right','D']]){
      const arrow={W:'Up',S:'Down',A:'Left',D:'Right'}[key];
      rows.push([mode==='missile'?{Forward:'Steer up',Left:'Steer left',Back:'Steer down',Right:'Steer right'}[dir]:dir,'Key'+key,...(mode==='bomb'?['Arrow'+arrow]:[])]);
    }
    rows.push([mode==='shuf'?'Duck / push / pull':mode==='brawl'?'Jump / lift / climb':mode==='slash'?'Jump / vault / pallet':mode==='missile'?'Launch / thrust / ready':'Jump','Space'],
      [mode==='gw'?'Sprint / aim':mode==='brawl'?'Dropkick':mode==='missile'?'Super boost':'Sprint','ShiftLeft','ShiftRight']);
    if(!['bomb','brawl','trash','hood','missile'].includes(mode))rows.push([mode==='shuf'?'Pay a card to pass':'Crouch','KeyC','ControlLeft','ControlRight']);
    if(!rows.some(row=>row.includes('Mouse2')))rows.push(['Previous spectator target','Mouse2']);
    rows.push(['Scoreboard','Tab'],['Chat','KeyT','Enter']);
    const keys=rows.flatMap(row=>row.slice(1)), values=keys.map(k=>saved[mode]?.[k]??k);
    maps[mode]=Object.fromEntries(keys.map(k=>[k,k]));
    if(values.every(valid)&&new Set(values).size===keys.length)keys.forEach((k,i)=>maps[mode][k]=values[i]);
  }
  const key=(mode,k)=>label(maps[mode]?.[k]||k);
  // Do not cascade replacements when two keys have been swapped.
  function hint(mode,text){
    if(/^[0-9]$/.test(text))return key(mode,'Digit'+text);
    const codes={'Left click':'Mouse0','left click':'Mouse0','Right click':'Mouse2','right click':'Mouse2',LMB:'Mouse0',RMB:'Mouse2',Shift:'ShiftLeft',Space:'Space',Ctrl:'ControlLeft',Tab:'Tab'};
    const group=keys=>keys.map(k=>key(mode,k)).join(' / ');
    return text.replace(/\b(WASD|Arrows|1-[34]|[Ll]eft click|[Rr]ight click|Wheel|LMB|RMB|Shift|Space|Ctrl|Tab|[A-Z])\b/g,t=>{
      if(t==='Wheel')return maps[mode]?.WheelUp==='WheelUp' && maps[mode]?.WheelDown==='WheelDown'?'Wheel':group(['WheelUp','WheelDown']);
      if(t==='WASD'||t==='Arrows'||t.startsWith('1-')){
        const keys=t==='WASD'?['KeyW','KeyA','KeyS','KeyD']:t==='Arrows'?['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']:Array.from({length:+t[2]},(_,i)=>'Digit'+(i+1));
        return keys.some(k=>maps[mode]?.[k]!==k)?group(keys):t;
      }
      return key(mode,codes[t]||'Key'+t);
    });
  }
  let mode, pending='';
  function render(msg='Select a control, then press a key or mouse button. Conflicts swap automatically.'){
    pending='';note.textContent=msg;
    list.innerHTML=layouts[mode].map(([title,...keys])=>'<div><span>'+title+'</span>'+keys.map(k=>
      '<button type="button" data-slot="'+k+'" aria-label="'+title+' '+key(mode,k)+'">'+key(mode,k)+'</button>').join('')+'</div>').join('');
  }
  function capture(code,e){
    if(!pending)return false;
    e.preventDefault();e.stopPropagation();
    if(code==='Escape'){render();return true;}
    if(!valid(code)){note.textContent='Choose another key. Escape cancels.';return true;}
    const map=maps[mode], other=Object.keys(map).find(k=>map[k]===code);
    if((code.startsWith('Wheel') && !pending.startsWith('Wheel')) ||
       (map[pending].startsWith('Wheel') && other && !other.startsWith('Wheel'))){
      note.textContent='For wheel controls choose an unused key or scroll direction.';
      return true;
    }
    if(other)map[other]=map[pending];
    map[pending]=code;
    store.set('lm-bindings-v1',maps);
    render(other&&other!==pending?'Bindings swapped.':'Binding updated.');
    return true;
  }
  $('bind-open').addEventListener('click',()=>{
    select.innerHTML=Object.keys(layouts).map(k=>'<option value="'+k+'">'+modes[k].name+'</option>').join('');
    select.value=mode=mode||'bomb';render();dialog.showModal();
  });
  select.addEventListener('change',()=>{mode=select.value;render();list.scrollTop=0;});
  $('bind-reset').addEventListener('click',()=>{
    for(const k in maps[mode])maps[mode][k]=k;
    store.set('lm-bindings-v1',maps);render('Defaults restored for '+modes[mode].name+'.');
  });
  $('bind-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{pending='';});
  list.addEventListener('click',e=>{
    const b=e.target.closest('[data-slot]');if(!b)return;
    pending=b.dataset.slot;b.textContent='…';note.textContent='Press a key or mouse button. Escape cancels.';
  });
  dialog.addEventListener('keydown',e=>{if(!e.repeat)capture(e.code,e);});
  dialog.addEventListener('mousedown',e=>{if(pending && !e.target.closest('#bind-reset,#bind-close,#bind-mode'))capture('Mouse'+e.button,e);});
  dialog.addEventListener('wheel',e=>{
    if(pending)capture(e.deltaY>0?'WheelDown':'WheelUp',e);
  },{passive:false});
  dialog.addEventListener('contextmenu',e=>e.preventDefault());
  return {key,hint,slot(m,code){
    const map=maps[m];
    if(!map)return code;
    return Object.keys(map).find(k=>map[k]===code);
  }};
};
