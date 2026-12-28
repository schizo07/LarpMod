// Ink League. Each hinged part merges its plates, dark borders and brush marks into one draw.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const T = root.THREE;
  let shared = null;
  const skin = () => shared || (shared = LM.E && LM.E.mat ? LM.E.mat(0xffffff, { vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }));
  const COSTUMES = ['jackal','shark','racer','ram','regent','hare','rook','punk','comet','pilot'];
  B.COSTUMES = COSTUMES;

  // Collects shapes with a colour and a place, then joins them into one mesh.
  class Clay {
    constructor() { this.list = []; }
    add(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx === undefined ? 1 : sx, sy === undefined ? sx === undefined ? 1 : sx : sy, sz === undefined ? sx === undefined ? 1 : sx : sz)));
      this.list.push([g, new T.Color(color)]);
      return this;
    }
    ball(r, color, x, y, z, sx, sy, sz) { return this.add(new T.SphereGeometry(r, 16, 11), color, x, y, z, 0, 0, 0, sx, sy, sz); }
    tube(r1, r2, h, color, x, y, z, rx, ry, rz) { return this.add(new T.CylinderGeometry(r1, r2, h, 14), color, x, y, z, rx, ry, rz); }
    pill(hh, r, color, x, y, z) { return this.add(B.capsuleGeometry(hh, r), color, x, y, z); }
    box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
    ring(r, t, color, x, y, z, rx, ry, rz) { return this.add(new T.TorusGeometry(r, t, 7, 20), color, x, y, z, rx, ry, rz); }
    mesh(material) {
      let n = 0; for (const [g] of this.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const [g, c] of this.list) {
        const k = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
        for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
        o += k; g.dispose();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.Mesh(geo, material || skin());
      m.castShadow = true; m.receiveShadow = true; m.userData.graybox = true;
      return m;
    }
  }
  const ink = 0x17162a, joint = 0x303149, ivory = 0xfff3d9;
  const light = new T.MeshBasicMaterial({ vertexColors: true });
  // Octagonal sections with a hard chamfer. Paint the underside and bevels as distinct ink washes.
  function plate(c, x, y, z, w, h, d, color, lean = 0) {
    const g = new T.CylinderGeometry(.5, .5, 1, 8, 1, false, Math.PI / 8).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) > 0 ? 1 : .84;
      p.setXYZ(i, p.getX(i)*w*k, p.getY(i)*h, p.getZ(i)*d*k);
    }
    g.computeVertexNormals();
    c.add(g, ink, x,y,z, 0,0,lean, 1.065,1.12,1.065);
    c.add(g, color, x,y+h*.08,z, 0,0,lean);
    // Keep a painted face proud of the outline on all sides.
    c.add(g, color, x,y+h*.04,z, 0,0,lean, 1.08,.83,1.08);
    g.dispose();
  }

  function crest(c, kind, paint, shine) {
    const spike = (x,y,z,h,r,tilt,sweep) => {
      const geo = new T.ConeGeometry(r,h,5);
      c.add(geo,ink,x,y,z,sweep,0,tilt);
      c.add(geo,paint,x,y+.012,z,sweep,0,tilt,1.05,.76,1.05);
    };
    switch (kind) {
      case 'jackal': case 'hare': case 'ram':
        for (const s of [-1,1]) {
          if (kind === 'ram') c.ring(.104,.039,ivory,s*.204,.09,0,0,Math.PI/2);
          else spike(s*.126,.238,-.04,kind === 'hare' ? .34 : .19,.075,-s*.23,-.24);
        }
        break;
      case 'shark':
        spike(0,.235,-.036,.29,.086,0,-.63);
        for(const s of [-1,1]) spike(s*.213,.064,-.066,.168,.051,-s*1.38,-.47);
        break;
      case 'punk':
        for (let i=-2;i<=2;i++) spike(0,.23-i*i*.011,i*.062,.215,.051,0,-.63);
        break;
      case 'regent': case 'rook':
        c.tube(.184,.17,.06,ink,0,.18,0);
        for(let i=0;i<6;i++) {
          const x=.145*Math.cos(i*Math.PI/3), z=.145*Math.sin(i*Math.PI/3);
          if(kind==='rook') c.box(.075,.1,.075,ivory,x,.224,z);
          else spike(x,.238,z,.145,.067,0,0);
        }
        break;
      case 'pilot':
        c.tube(.011,.014,.22,ink,.187,.2,0,0,0,-.22).ball(.031,shine,.21,.312,0);
        break;
      case 'comet':
        for (const s of [-1,1]) spike(s*.21,.153,-.145,.38,.076,-s*.55,-1.03);
        break;
      case 'racer':
        c.box(.078,.027,.285,ink,0,.194,0).box(.046,.029,.292,ivory,0,.196,0);
        c.box(.36,.029,.14,ink,0,.118,.173,.13).box(.34,.021,.15,paint,0,.13,.171,.13);
        break;
    }
  }

  // Identical topology in both poses lets the GPU curl all five digits in
  // one draw. Local -Y runs down the arm, +Z points into the palm.
  let fingerMaterial;
  function fingers(side, paint, shine) {
    function pose(closed) {
      const c = new Clay();
      for(let i=0;i<4;i++) {
        const x=side*(i-1.5)*.045, size=[.95,1,.94,.8][i];
        let y=-.126, z=-.038;
        for(let j=0;j<3;j++) {
          const length=[.056,.043,.032][j]*size;
          const bend=closed ? [.43,1.59,2.75][j] : [.02,.19,.42][j];
          const dy=-length*Math.cos(bend), dz=length*Math.sin(bend);
          c.box(.044,length+.009,.055,ink,x,y+dy/2,z+dz/2,-bend);
          c.box(.036,length-.003,.058,j===0?paint:j===1?shine:joint,x,y+dy/2,z+dz/2,-bend);
          y+=dy; z+=dz;
        }
      }
      // An opposing thumb folds across the fingers when holding a rail.
      const angle=closed ? 1.12 : -.45;
      c.box(.066,.091,.064,ink,-side*.092,-.098,.041,-.67,0,-side*.3);
      c.box(.056,.082,.068,paint,-side*.092,-.098,.041,-.67,0,-side*.3);
      const tx=side*(-.096+.036*Math.sin(angle)), ty=-.13-.034*Math.cos(angle);
      c.box(.061,.089,.058,ink,tx,ty,.078,-.12,0,angle*side);
      c.box(.051,.074,.062,shine,tx,ty,.078,-.12,0,angle*side);
      return c.mesh(fingerMaterial);
    }
    if(!fingerMaterial) {
      fingerMaterial=skin().clone();
      fingerMaterial.morphTargets=fingerMaterial.morphNormals=true;
      fingerMaterial.onBeforeCompile=skin().onBeforeCompile;
    }
    const hand=pose(false), fist=pose(true);
    for(const key of ['position','normal']) hand.geometry.morphAttributes[key]=[fist.geometry.attributes[key]];
    hand.updateMorphTargets();
    hand.morphTargetInfluences[0]=.5;
    return hand;
  }

  B.look = function (f) {
    const paint = new T.Color(f.color), shadow = paint.clone().multiplyScalar(.42);
    const shine = paint.clone().lerp(new T.Color(ivory),.56);
    const kind = COSTUMES[(f.costume | 0) % COSTUMES.length];
    const clay = Array.from({length:11},()=>new Clay()), [hip,chest,head] = clay;
    plate(hip,0,0,0,.41,.26,.35,joint);
    plate(hip,0,.09,0,.44,.09,.39,ink);
    hip.box(.116,.074,.04,ivory,0,.09,.19).box(.07,.04,.02,paint,0,.09,.215);
    plate(chest,0,-.055,0,.425,.39,.38,joint);
    plate(chest,0,.084,0,.512,.223,.419,paint);
    plate(chest,0,.204,0,.36,.094,.35,shadow);
    // Broad scarf tails, layered back chevron and clipped enamel breastplates.
    for(const s of [-1,1]) {
      chest.box(.21,.059,.024,ink,s*.087,.046,-.207,0,0,s*.42)
           .box(.188,.028,.026,ivory,s*.087,.05,-.21,0,0,s*.42)
           .box(.183,.073,.046,ivory,s*.093,.084,.187,0,s*.25,s*.35)
           .box(.072,.075,.046,shadow,s*.146,.198,-.172);
      for(let i=0;i<3;i++) chest.box(.048,.009,.014,ink,s*(.08+i*.024),.126+i*.01,.213,0,0,-.87*s);
      chest.box(.077,s<0 ? .24 : .17,.034,ink,s*.08,.113,-.244,.42,0,s*.45)
           .box(.062,s<0 ? .22 : .15,.038,paint,s*.08,.116,-.244,.42,0,s*.45);
    }
    plate(head,0,0,0,.43,.325,.4,paint);
    plate(head,0,.127,0,.396,.115,.38,shine);
    plate(head,0,-.117,.037,.34,.116,.374,ivory);
    head.box(.327,.124,.086,ink,0,.017,.185);
    for(const s of [-1,1]) {
      head.tube(.089,.089,.065,ink,s*.201,0,0,0,0,Math.PI/2)
          .tube(.066,.066,.07,ivory,s*.205,0,0,0,0,Math.PI/2)
          .tube(.046,.046,.076,shadow,s*.207,0,0,0,0,Math.PI/2);
      head.box(.048,.083,.069,paint,s*.153,-.085,.18,0,0,-s*.41);
      for(let i=0;i<2;i++) head.box(.012,.049,.015,ink,s*(.019+i*.026),-.117,.219,0,0,-s*.18);
    }
    // The chase camera sees the back most often. Give each helmet a different
    // racing numeral with a dark enamel surround and vent strokes at the sides.
    const digits = [63,6,91,79,102,109,125,7,127,111];
    const mask = digits[COSTUMES.indexOf(kind)];
    head.box(.116,.144,.031,ink,0,.004,-.19);
    [[0,1],[-1,.5],[-1,-.5],[0,-1],[1,-.5],[1,.5],[0,0]].forEach(([x,y],i)=>{
      if(mask & (1<<i)) head.box(x ? .014 : .062,x ? .048 : .014,.014,ivory,x*.032,y*.053,-.209);
    });
    for(const side of [-1,1]) for(let j=0;j<3;j++)
      head.box(.055,.012,.024,ink,side*.108,.04-.033*j,-.164,0,side*-.78,side*.18);
    crest(head,kind,paint,shine);
    for(const s of [-1,1]) {
      const arm = s<0?3:5, leg=arm+4, glove=clay[arm+1], boot=clay[leg+1];
      clay[arm].pill(.073,.074,ink);
      plate(clay[arm],0,.079,0,.225,.161,.22,paint,-s*.14);
      plate(clay[arm],0,.138,0,.181,.068,.18,ivory);
      glove.pill(.078,.071,joint);
      plate(glove,0,.017,0,.193,.137,.19,ivory);
      plate(glove,0,-.094,0,.207,.097,.149,paint);
      glove.box(.117,.059,.026,ink,0,-.094,-.068).box(.084,.024,.029,shine,0,-.094,-.071);
      for(let j=0;j<4;j++) glove.box(.031,.042,.021,ivory,(j-1.5)*.044,-.129,-.062);
      clay[leg].pill(.061,.09,ink);
      plate(clay[leg],0,.043,0,.196,.181,.2,shadow);
      plate(boot,0,.027,0,.19,.215,.191,paint);
      boot.box(.133,.033,.032,ivory,0,.016,-.085);
      plate(boot,0,-.091,.036,.201,.104,.296,joint);
      boot.box(.17,.034,.252,ink,0,-.139,.034).box(.143,.028,.068,ivory,0,-.099,.142)
          .box(.113,.081,.036,ivory,0,.079,.094,.12);
    }
    const parts=clay.map(c=>{const g=new T.Group();g.add(c.mesh());return g;});
    const eyes=new T.Group(),out=new T.Group(),open=new Clay(),shut=new Clay();
    for(const s of [-1,1]) {
      open.box(.109,.035,.014,shine,s*.077,0,0,0,0,s*.25)
          .box(.061,.018,.016,0xffffff,s*.061,-.003,.002,0,0,s*.25);
      for(const r of [-1,1]) shut.box(.082,.019,.015,0xff5952,s*.076,0,0,0,0,r*.785);
    }
    for(const [g,c] of [[eyes,open],[out,shut]]) {
      g.position.set(0,.015,.234);
      const m=c.mesh(light); m.castShadow=false; g.add(m); g.userData.graybox=true; parts[2].add(g);
    }
    out.visible=false;
    const hands=[fingers(-1,paint,shine),fingers(1,paint,shine)];
    hands.forEach((hand,i)=>parts[4+i*2].add(hand));
    return {parts,eyes,out,hands};
  };
  B.Clay = Clay;
})(typeof window !== 'undefined' ? window : globalThis);
