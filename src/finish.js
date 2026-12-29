// Desktop finish. Resolve the *same* depth-tested scene used for gameplay.
// Paired depth slopes cancel on flat and pitched surfaces, including stairs.
// A near contact gets a soft cool shadow. Long discontinuities get a fine
// ink edge on the near side only, with no geometry inflation or extra rays.
(function () {
  'use strict';
  const {LM, THREE:T}=window, {E}=LM;
  let pass;
  function makePass() {
    const target = new T.WebGLMultisampleRenderTarget(1,1,{stencilBuffer:false});
    target.samples = 4;
    target.depthTexture = new T.DepthTexture(1,1,T.UnsignedIntType);
    const uniforms = { frame:{value:target.texture}, depths:{value:target.depthTexture},
      pixel:{value:new T.Vector2()}, range:{value:new T.Vector2()} };
    const material = new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,
      vertexShader:`
        varying vec2 tc;
        void main(){
          tc=position.xy*.5+.5;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        varying vec2 tc;
        uniform sampler2D frame;
        uniform sampler2D depths;
        uniform vec2 pixel;
        uniform vec2 range;
        float depth(vec2 uv) {
          float z = texture2D(depths,uv).x;
          return range.x / (1.-z*range.y);
        }
        float slope(float dz,float r) {
          return dz * inversesqrt(dz*dz + r*r) * (1.-smoothstep(.22,1.,abs(dz)));
        }
        float contact(vec2 off,float z,float r) {
          float a=z-depth(tc+off), b=z-depth(tc-off);
          return max(0.,slope(a,r)+slope(b,r)-.075);
        }
        float edge(vec2 off,float z) {
          float a=depth(tc+off)-z, b=depth(tc-off)-z;
          return smoothstep(.017,.074,max(a,b)/z);
        }
        vec3 highlight(vec2 off) {
          vec3 v=texture2D(frame,tc+pixel*off).rgb;
          return v*smoothstep(.72,1.,dot(v,vec3(.27,.62,.11)));
        }
        void main(){
          vec3 col=texture2D(frame,tc).rgb;
          float z=depth(tc);
          if(z<65.) {
            float scale = clamp(.165/(z*pixel.y),3.5,29.);
            float farZ = 1.-smoothstep(13.,52.,z);
            float inner = clamp(.79+.24*pixel.y*720.,.85,1.26);
            float line = max(edge(vec2(inner*pixel.x,0.),z),edge(vec2(0.,inner*pixel.y),z));
            vec2 ray=vec2(.981,.194);
            float shadow=0.;
            for (int i=0; i<5; i++) {
              vec2 radius=pixel*scale*ray;
              shadow+=contact(radius,z,scale*z*pixel.y*1.31);
              shadow+=contact(radius*.32,z,scale*z*pixel.y*.43);
              ray=mat2(.809017,.587785,-.587785,.809017)*ray;
            }
            float amount=clamp(shadow*.093,0.,.59);
            col*=1.-vec3(1.05,.97,.8)*amount*farZ;
            col=mix(col,col*vec3(.34,.32,.41)+vec3(.012,.009,.017),line*farZ*.72);
          }
          vec3 soft=highlight(vec2(4.,0.))+highlight(vec2(-4.,0.))+highlight(vec2(0.,4.))+highlight(vec2(0.,-4.));
          soft+=.6*(highlight(vec2(9.,7.))+highlight(vec2(-9.,7.))+highlight(vec2(9.,-7.))+highlight(vec2(-9.,-7.)));
          col+=soft*.039;
          vec2 p=tc*2.-1.;
          col=(col-.35)*1.044+.35+vec3(.0,.003,.012);
          col*=1.-.126*smoothstep(.27,1.97,dot(p,p));
          gl_FragColor=vec4(col,1.);
        }`
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
    const quad=new T.Mesh(g,material);
    quad.frustumCulled=false;
    const stage=new T.Scene(), lens=new T.Camera();
    stage.add(quad);
    return {
      dispose() { target.dispose(); material.dispose(); g.dispose(); },
      render(renderer,scene,camera) {
        const {width,height}=renderer.domElement;
        target.setSize(width,height);
        uniforms.pixel.value.set(1/width,1/height);
        uniforms.range.value.set(camera.near,1-camera.near/camera.far);
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        const reset=renderer.info.autoReset;
        renderer.info.autoReset=false;
        renderer.render(stage,lens);
        renderer.info.autoReset=reset;
      }
    };
  }
  E.drawFrame = (renderer,scene,camera) => {
    E.finishing = !(!E.high || E.mobile || !renderer.capabilities?.isWebGL2);
    if (!E.finishing) {
      if (pass) { pass.dispose(); pass=null; }
      renderer.render(scene,camera);
    } else {
      if (!pass) pass=makePass();
      pass.render(renderer,scene,camera);
    }
  };
})();
