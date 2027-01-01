// LarpMod maps and prop catalog. Everything here is original: simple shapes and colours.
// Part: [shape, sx, sy, sz, px, py, pz, colour, 'x' to lay a cylinder along z]
//   shape b = box, c = cylinder (sx = diameter, sy = height), k = cone, s = sphere (sx = diameter)
// Box: [x, yBottom, z, w, h, d, colour, flag]  flag: 0 solid, 1 looks only, 2 invisible wall, 'gate'
// Prop: [type, x, z, quarterTurns, yBottom]
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};

  const PROPS = {
    crate: { n: 'Crate', p: [['b', .8, .8, .8, 0, .4, 0, 0xb98a4f], ['b', .84, .1, .84, 0, .12, 0, 0x8c6234], ['b', .84, .1, .84, 0, .68, 0, 0x8c6234]] },
    smallbox: { n: 'Box', p: [['b', .45, .35, .4, 0, .175, 0, 0xc9a36b], ['b', .47, .02, .12, 0, .355, 0, 0xeadcb4]] },
    barrel: { n: 'Barrel', p: [['c', .6, .9, 0, 0, .45, 0, 0x3f7fbf], ['c', .63, .06, 0, 0, .2, 0, 0x2c5d8f], ['c', .63, .06, 0, 0, .7, 0, 0x2c5d8f]] },
    chair: { n: 'Chair', p: [['b', .46, .06, .46, 0, .45, 0, 0x9b5b33], ['b', .05, .44, .05, .19, .22, .19, 0x6e3f22], ['b', .05, .44, .05, -.19, .22, .19, 0x6e3f22], ['b', .05, .44, .05, .19, .22, -.19, 0x6e3f22], ['b', .05, .44, .05, -.19, .22, -.19, 0x6e3f22], ['b', .46, .5, .05, 0, .73, -.2, 0x9b5b33]] },
    table: { n: 'Table', p: [['b', 1.4, .07, .8, 0, .73, 0, 0xc08a52], ['b', .07, .7, .07, .62, .35, .32, 0x7a5230], ['b', .07, .7, .07, -.62, .35, .32, 0x7a5230], ['b', .07, .7, .07, .62, .35, -.32, 0x7a5230], ['b', .07, .7, .07, -.62, .35, -.32, 0x7a5230]] },
    ctable: { n: 'Coffee table', p: [['b', 1.1, .06, .6, 0, .42, 0, 0x7a5230], ['b', .06, .4, .06, .48, .2, .24, 0x5b3d22], ['b', .06, .4, .06, -.48, .2, .24, 0x5b3d22], ['b', .06, .4, .06, .48, .2, -.24, 0x5b3d22], ['b', .06, .4, .06, -.48, .2, -.24, 0x5b3d22]] },
    sofa: { n: 'Sofa', p: [['b', 1.8, .42, .85, 0, .21, 0, 0x5a6e9e], ['b', 1.8, .5, .2, 0, .62, -.32, 0x4c5e88], ['b', .2, .3, .85, .8, .57, 0, 0x4c5e88], ['b', .2, .3, .85, -.8, .57, 0, 0x4c5e88]] },
    plant: { n: 'Plant', p: [['c', .4, .4, 0, 0, .2, 0, 0xb5522e], ['s', .75, 0, 0, 0, .75, 0, 0x3f9a46], ['s', .5, 0, 0, .12, 1.05, .05, 0x52b35a]] },
    lamp: { n: 'Lamp', p: [['c', .32, .05, 0, 0, .025, 0, 0x333333], ['c', .05, 1.4, 0, 0, .72, 0, 0x555555], ['k', .46, .36, 0, 0, 1.5, 0, 0xf3e3b5]] },
    tv: { n: 'TV', p: [['b', .9, .45, .4, 0, .225, 0, 0x2b2b2b], ['b', 1.0, .6, .08, 0, .78, 0, 0x111111], ['b', .92, .52, .01, 0, .78, .045, 0x29435e]] },
    fridge: { n: 'Fridge', p: [['b', .8, 1.8, .7, 0, .9, 0, 0xe9eef2], ['b', .04, .5, .04, .3, 1.2, .37, 0x999999], ['b', .81, .02, .71, 0, 1.2, 0, 0xbfc6cc]] },
    bin: { n: 'Bin', p: [['c', .4, .55, 0, 0, .275, 0, 0x6b8f71], ['c', .44, .05, 0, 0, .57, 0, 0x4d6b52]] },
    can: { n: 'Soda can', p: [['c', .12, .18, 0, 0, .09, 0, 0xd23b3b], ['c', .122, .02, 0, 0, .17, 0, 0xcccccc]] },
    mug: { n: 'Mug', p: [['c', .11, .12, 0, 0, .06, 0, 0xfafafa], ['b', .02, .07, .05, .065, .06, 0, 0xfafafa]] },
    kettle: { n: 'Kettle', p: [['c', .22, .24, 0, 0, .12, 0, 0xdedede], ['b', .04, .12, .14, 0, .25, 0, 0x333333], ['b', .04, .04, .12, 0, .15, .15, 0xdedede]] },
    microwave: { n: 'Microwave', p: [['b', .5, .3, .36, 0, .15, 0, 0xdddddd], ['b', .3, .22, .01, -.05, .15, .181, 0x222222]] },
    bookshelf: { n: 'Bookshelf', p: [['b', 1.0, 1.9, .35, 0, .95, 0, 0x7a5230], ['b', .9, .3, .3, 0, .45, .03, 0xc0392b], ['b', .9, .3, .3, 0, 1.0, .03, 0x2e86c1], ['b', .9, .3, .3, 0, 1.55, .03, 0x27ae60]] },
    bed: { n: 'Bed', p: [['b', 1.5, .4, 2.0, 0, .2, 0, 0x8a5a3c], ['b', 1.4, .2, 1.9, 0, .5, 0, 0xf2f2f2], ['b', 1.42, .06, 1.2, 0, .63, .35, 0x4f7cff], ['b', .9, .12, .35, 0, .66, -.7, 0xffffff], ['b', 1.5, .9, .08, 0, .45, -.98, 0x8a5a3c]] },
    drawers: { n: 'Drawers', p: [['b', .9, .9, .45, 0, .45, 0, 0xa8794f], ['b', .8, .02, .01, 0, .3, .226, 0x5b3d22], ['b', .8, .02, .01, 0, .6, .226, 0x5b3d22]] },
    washer: { n: 'Washer', p: [['b', .65, .85, .6, 0, .425, 0, 0xf4f4f4], ['c', .42, .03, 0, 0, .45, .31, 0x8fb3c9, 'x']] },
    toilet: { n: 'Toilet', p: [['c', .36, .38, 0, 0, .19, .05, 0xffffff], ['c', .46, .1, 0, 0, .42, .05, 0xffffff], ['b', .45, .45, .2, 0, .55, -.22, 0xffffff]] },
    bucket: { n: 'Bucket', p: [['c', .32, .34, 0, 0, .17, 0, 0x2e9fd9], ['c', .34, .03, 0, 0, .33, 0, 0x1f7fb3]] },
    cone: { n: 'Traffic cone', p: [['b', .4, .04, .4, 0, .02, 0, 0xff6a00], ['k', .3, .6, 0, 0, .33, 0, 0xff6a00], ['c', .2, .08, 0, 0, .33, 0, 0xffffff]] },
    tire: { n: 'Tyre', p: [['c', .7, .25, 0, 0, .35, 0, 0x222222, 'x'], ['c', .36, .26, 0, 0, .35, 0, 0x777777, 'x']] },
    melon: { n: 'Watermelon', p: [['s', .38, 0, 0, 0, .19, 0, 0x2f8f3a]] },
    ball: { n: 'Ball', p: [['s', .3, 0, 0, 0, .15, 0, 0xff4f6d]] },
    pallet: { n: 'Pallet', p: [['b', 1.1, .14, 1.0, 0, .07, 0, 0xc49a5c]] },
    log: { n: 'Log', p: [['c', .45, 1.6, 0, 0, .225, 0, 0x5c4030, 'x']] },
    rock: { n: 'Rock', p: [['s', .9, 0, 0, 0, .3, 0, 0x6d6f73]] },
    stump: { n: 'Stump', p: [['c', .6, .5, 0, 0, .25, 0, 0x6b4a33]] },
    counter: { n: 'Counter', p: [['b', 1.0, .86, .6, 0, .43, 0, 0xe8e2d4, 0, 'wood'], ['b', 1.04, .05, .64, 0, .885, 0, 0x4a4a4a], ['b', .02, .6, .01, 0, .45, .301, 0x9a9a9a]] },
    stove: { n: 'Stove', p: [['b', .7, .86, .6, 0, .43, 0, 0xdedede], ['b', .72, .04, .62, 0, .88, 0, 0x222222], ['c', .16, .02, 0, -.15, .91, -.12, 0x555555], ['c', .16, .02, 0, .15, .91, .12, 0x555555], ['b', .5, .3, .01, 0, .45, .301, 0x333333]] },
    sink: { n: 'Sink', p: [['c', .18, .8, 0, 0, .4, 0, 0xffffff], ['b', .55, .15, .42, 0, .85, 0, 0xffffff], ['c', .04, .18, 0, 0, .98, -.15, 0xbbbbbb]] },
    bathtub: { n: 'Bathtub', p: [['b', 1.7, .55, .75, 0, .275, 0, 0xffffff], ['b', 1.5, .02, .55, 0, .551, 0, 0xbfe3f2]] },
    wardrobe: { n: 'Wardrobe', p: [['b', 1.1, 2.0, .6, 0, 1.0, 0, 0x8a6240, 0, 'wood'], ['b', .01, 1.8, .01, 0, 1.0, .301, 0x3b2a1e], ['b', .03, .2, .03, -.08, 1.05, .31, 0xcccccc], ['b', .03, .2, .03, .08, 1.05, .31, 0xcccccc]] },
    armchair: { n: 'Armchair', p: [['b', .85, .42, .8, 0, .21, 0, 0x8e3b46], ['b', .85, .5, .2, 0, .62, -.3, 0x7a323c], ['b', .16, .28, .8, .345, .56, 0, 0x7a323c], ['b', .16, .28, .8, -.345, .56, 0, 0x7a323c]] },
    desk: { n: 'Desk', p: [['b', 1.4, .05, .7, 0, .74, 0, 0xd8c4a0, 0, 'wood'], ['b', .05, .72, .66, .66, .36, 0, 0x777777], ['b', .05, .72, .66, -.66, .36, 0, 0x777777], ['b', .4, .6, .6, .43, .38, 0, 0xcfc7b8]] },
    computer: { n: 'Computer', p: [['b', .5, .32, .04, 0, .36, 0, 0x1a1a1a], ['b', .46, .28, .01, 0, .36, .021, 0x3d6e9e, 0, 'glow'], ['b', .06, .18, .06, 0, .1, -.02, 0x333333], ['b', .22, .02, .16, 0, .01, -.02, 0x333333]] },
    officechair: { n: 'Office chair', p: [['c', .5, .05, 0, 0, .04, 0, 0x222222], ['c', .05, .4, 0, 0, .25, 0, 0x555555], ['b', .5, .08, .48, 0, .49, 0, 0x2b2f3a], ['b', .46, .55, .07, 0, .82, -.22, 0x2b2f3a]] },
    watercooler: { n: 'Water cooler', p: [['b', .35, .95, .35, 0, .475, 0, 0xeeeeee], ['c', .3, .45, 0, 0, 1.18, 0, 0x7fc4f0]] },
    copier: { n: 'Copier', p: [['b', .9, .9, .65, 0, .45, 0, 0xd9d9d9], ['b', .6, .12, .45, 0, .96, -.05, 0xbfbfbf], ['b', .3, .02, .2, .2, .91, .2, 0x333333]] },
    filecab: { n: 'Filing cabinet', p: [['b', .5, 1.3, .6, 0, .65, 0, 0x8a8f96, 0, 'metal'], ['b', .3, .03, .01, 0, .35, .301, 0x444444], ['b', .3, .03, .01, 0, .75, .301, 0x444444], ['b', .3, .03, .01, 0, 1.1, .301, 0x444444]] },
    vending: { n: 'Vending machine', p: [['b', 1.0, 1.9, .8, 0, .95, 0, 0xc0392b], ['b', .65, 1.3, .01, -.1, 1.15, .401, 0x2c4a66, 0, 'glow'], ['b', .2, .4, .01, .35, 1.2, .401, 0x111111]] },
    whiteboard: { n: 'Whiteboard', p: [['b', 1.6, 1.0, .05, 0, 1.5, 0, 0xffffff], ['b', 1.7, .08, .1, 0, .96, .03, 0x999999], ['b', .05, 1.0, .05, -.7, .5, 0, 0x999999], ['b', .05, 1.0, .05, .7, .5, 0, 0x999999]] },
    grandclock: { n: 'Grandfather clock', p: [['b', .5, 2.1, .4, 0, 1.05, 0, 0x5b3a22, 0, 'wood'], ['c', .36, .02, 0, 0, 1.75, .205, 0xf4ead2, 'x'], ['c', .12, .02, 0, 0, .9, .205, 0xd4af37, 'x']] },
    candelabra: { n: 'Candelabra', p: [['c', .2, .05, 0, 0, .025, 0, 0xd4af37], ['c', .04, .9, 0, 0, .47, 0, 0xd4af37], ['b', .4, .03, .04, 0, .9, 0, 0xd4af37], ['c', .05, .15, 0, -.18, 1.0, 0, 0xfffbe8], ['c', .05, .15, 0, .18, 1.0, 0, 0xfffbe8], ['c', .05, .15, 0, 0, 1.0, 0, 0xfffbe8], ['s', .05, 0, 0, 0, 1.1, 0, 0xffc04d, 0, 'glow']] },
    globe: { n: 'Globe', p: [['c', .3, .04, 0, 0, .02, 0, 0x5b3a22], ['c', .04, .7, 0, 0, .37, 0, 0x5b3a22], ['s', .45, 0, 0, 0, .95, 0, 0x3f78b5]] },
    piano: { n: 'Piano', p: [['b', 1.5, 1.2, .6, 0, .6, 0, 0x151515], ['b', 1.4, .04, .25, 0, .75, .42, 0xf5f5f5], ['b', 1.4, .73, .05, 0, .365, .52, 0x151515]] },
    car: { n: 'Car', p: [['b', 1.8, .6, 4.0, 0, .55, 0, 0x2e6fbd], ['b', 1.6, .55, 2.0, 0, 1.12, .2, 0x2e6fbd], ['b', 1.62, .42, 1.8, 0, 1.12, .2, 0x9cc9e8], ['c', .62, .24, 0, .85, .31, 1.3, 0x1a1a1a, 'z'], ['c', .62, .24, 0, -.85, .31, 1.3, 0x1a1a1a, 'z'], ['c', .62, .24, 0, .85, .31, -1.3, 0x1a1a1a, 'z'], ['c', .62, .24, 0, -.85, .31, -1.3, 0x1a1a1a, 'z'], ['b', .3, .12, .02, .6, .65, 2.0, 0xfff6c2, 0, 'glow'], ['b', .3, .12, .02, -.6, .65, 2.0, 0xfff6c2, 0, 'glow']] },
    tractor: { n: 'Tractor', p: [['b', 1.2, .9, 2.4, 0, .95, 0, 0xb3261e], ['b', 1.1, 1.1, 1.0, 0, 1.9, -.5, 0x222222], ['c', 1.4, .35, 0, .75, .7, -.6, 0x1a1a1a, 'z'], ['c', 1.4, .35, 0, -.75, .7, -.6, 0x1a1a1a, 'z'], ['c', .8, .25, 0, .65, .4, .9, 0x1a1a1a, 'z'], ['c', .8, .25, 0, -.65, .4, .9, 0x1a1a1a, 'z']] },
    shelf: { n: 'Shelf', p: [['b', 1.2, .04, .45, 0, .4, 0, 0x6b6b6b], ['b', 1.2, .04, .45, 0, 1.0, 0, 0x6b6b6b], ['b', 1.2, .04, .45, 0, 1.6, 0, 0x6b6b6b], ['b', .04, 1.8, .04, .58, .9, .2, 0x444444], ['b', .04, 1.8, .04, -.58, .9, .2, 0x444444], ['b', .04, 1.8, .04, .58, .9, -.2, 0x444444], ['b', .04, 1.8, .04, -.58, .9, -.2, 0x444444], ['b', .4, .3, .35, -.3, .57, 0, 0xc9a36b], ['b', .5, .25, .35, .25, 1.15, 0, 0x5a7fa8]] },
    bench: { n: 'Bench', p: [['b', 1.6, .06, .4, 0, .45, 0, 0x8a6240, 0, 'wood'], ['b', .06, .45, .4, .7, .225, 0, 0x333333], ['b', .06, .45, .4, -.7, .225, 0, 0x333333], ['b', 1.6, .35, .05, 0, .75, -.18, 0x8a6240, 0, 'wood']] },
    coatrack: { n: 'Coat rack', p: [['c', .35, .04, 0, 0, .02, 0, 0x3b2a1e], ['c', .05, 1.7, 0, 0, .87, 0, 0x3b2a1e], ['s', .12, 0, 0, 0, 1.75, 0, 0x3b2a1e], ['b', .4, .6, .15, 0, 1.3, .08, 0x6b2d2d]] },
    toolbox: { n: 'Toolbox', p: [['b', .55, .28, .25, 0, .14, 0, 0xc0392b], ['b', .3, .04, .04, 0, .31, 0, 0x222222]] },
    hydrant: { n: 'Hydrant', p: [['c', .3, .6, 0, 0, .3, 0, 0xd62c2c], ['s', .3, 0, 0, 0, .62, 0, 0xd62c2c], ['c', .14, .4, 0, 0, .42, 0, 0xd62c2c, 'z']] },
    mailbox: { n: 'Mailbox', p: [['c', .08, 1.0, 0, 0, .5, 0, 0x333333], ['b', .25, .25, .45, 0, 1.1, 0, 0x2b5ea7]] },
    barrier: { n: 'Road barrier', p: [['b', 1.6, .8, .4, 0, .4, 0, 0xe8e8e8], ['b', 1.62, .18, .42, 0, .62, 0, 0xd62c2c]] },
    umbrella: { n: 'Patio table', p: [['c', .8, .04, 0, 0, .74, 0, 0xffffff], ['c', .05, 2.2, 0, 0, 1.1, 0, 0x999999], ['k', 2.0, .45, 0, 0, 2.25, 0, 0xe74c3c], ['c', .5, .04, 0, 0, .02, 0, 0x999999]] },
    fruitcrate: { n: 'Fruit crate', p: [['b', .6, .3, .4, 0, .15, 0, 0xb98a4f, 0, 'wood'], ['s', .14, 0, 0, -.15, .33, 0, 0xe67e22], ['s', .14, 0, 0, 0, .33, .05, 0xe74c3c], ['s', .14, 0, 0, .15, .33, -.05, 0xf1c40f]] },
    haybale: { n: 'Hay bale', p: [['b', 1.2, .6, .6, 0, .3, 0, 0xd9b45a, 0, 'grass']] },
    pumpkin: { n: 'Pumpkin', p: [['s', .5, 0, 0, 0, .22, 0, 0xe67e22], ['c', .05, .12, 0, 0, .48, 0, 0x4a6b2a]] },
    wheelbarrow: { n: 'Wheelbarrow', p: [['b', .7, .3, 1.0, 0, .55, 0, 0x2e8b57], ['c', .3, .08, 0, 0, .15, .5, 0x222222, 'z'], ['b', .05, .5, .05, .25, .25, -.4, 0x555555], ['b', .05, .5, .05, -.25, .25, -.4, 0x555555]] },
    dumpster: { n: 'Dumpster', p: [['b', 1.8, 1.2, 1.0, 0, .65, 0, 0x2e7d4f, 0, 'metal'], ['b', 1.85, .08, 1.05, 0, 1.28, 0, 0x245f3c]] },
    trashbag: { n: 'Trash bag', p: [['s', .5, 0, 0, 0, .22, 0, 0x1b1b1b], ['c', .08, .1, 0, 0, .48, 0, 0x1b1b1b]] },
    spool: { n: 'Cable spool', p: [['c', 1.0, .08, 0, 0, .5, -.3, 0x8a6240, 'x'], ['c', 1.0, .08, 0, 0, .5, .3, 0x8a6240, 'x'], ['c', .5, .6, 0, 0, .5, 0, 0x6b4a33, 'x']] },
    gascan: { n: 'Gas can', p: [['b', .3, .35, .18, 0, .175, 0, 0xc0392b], ['c', .05, .12, 0, .1, .4, 0, 0x222222]] },
    teddy: { n: 'Teddy bear', p: [['s', .3, 0, 0, 0, .15, 0, 0x9c6b3e], ['s', .2, 0, 0, 0, .38, 0, 0x9c6b3e], ['s', .07, 0, 0, -.08, .47, 0, 0x9c6b3e], ['s', .07, 0, 0, .08, .47, 0, 0x9c6b3e]] },
    acunit: { n: 'AC unit', p: [['b', 1.0, .8, .7, 0, .4, 0, 0xc9ced3, 0, 'metal'], ['c', .56, .02, 0, 0, .42, .355, 0x4a4f55, 'x'], ['b', 1.02, .04, .72, 0, .8, 0, 0x9aa0a6]] },
    radio: { n: 'Radio', p: [['b', .4, .25, .15, 0, .125, 0, 0x6d4c41], ['c', .14, .02, 0, -.08, .13, .076, 0x222222, 'x'], ['b', .02, .3, .02, .15, .35, 0, 0x999999]] },
  };

  // seeded random, so every phone builds the same map
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const rd = (v) => Math.round(v * 100) / 100;

  // a straight wall with door gaps. along 'x': wall runs along x at z = fixed
  // y0 (optional): height of the floor the wall stands on
  function seg(B, along, fixed, a, b, doors, H, T, col, kind, flag, dw, y0) {
    dw = dw || 1.6; y0 = y0 || 0;
    let cur = a;
    const put = (p, q, y, h) => { if (q - p < .01) return; y = rd(y + y0); along === 'x' ? B.push([rd((p + q) / 2), y, fixed, rd(q - p), h, T, col, flag || 0, kind]) : B.push([fixed, y, rd((p + q) / 2), T, h, rd(q - p), col, flag || 0, kind]); };
    doors.slice().sort((p, q) => p[0] - q[0]).forEach(([dc, w]) => {
      w = w || dw;
      const p = dc - w / 2, q = dc + w / 2;
      put(cur, p, 0, H);
      put(p, q, w > 2 ? 2.8 : 2.2, H - (w > 2 ? 2.8 : 2.2));
      cur = q;
    });
    put(cur, b, 0, H);
  }

  // what goes in each kind of room. place: w against a wall, k corner, c middle, o on a table top,
  // set = table with chairs, desk = desk with chair and computer
  const FURN = {
    living: [['sofa', 'w'], ['tv', 'w'], ['ctable', 'c'], ['armchair', 'w'], ['plant', 'k'], ['lamp', 'k'], ['bookshelf', 'w'], ['mug', 'o'], ['radio', 'o'], ['ball', 'c']],
    kitchen: [['counter', 'w'], ['counter', 'w'], ['stove', 'w'], ['fridge', 'w'], ['counter', 'w'], ['bin', 'k'], ['table', 'set'], ['microwave', 'o'], ['kettle', 'o'], ['mug', 'o'], ['can', 'o']],
    dining: [['table', 'set'], ['drawers', 'w'], ['plant', 'k'], ['grandclock', 'w'], ['mug', 'o'], ['can', 'o'], ['lamp', 'k']],
    bedroom: [['bed', 'w'], ['drawers', 'w'], ['wardrobe', 'w'], ['lamp', 'k'], ['plant', 'k'], ['teddy', 'c'], ['smallbox', 'c'], ['mug', 'o'], ['ball', 'c']],
    bath: [['toilet', 'w'], ['sink', 'w'], ['bathtub', 'w'], ['bucket', 'k'], ['bin', 'k'], ['washer', 'w']],
    garage: [['car', 'c'], ['shelf', 'w'], ['shelf', 'w'], ['washer', 'w'], ['crate', 'k'], ['barrel', 'k'], ['tire', 'c'], ['gascan', 'c'], ['toolbox', 'o'], ['bucket', 'k']],
    hall: [['plant', 'k'], ['coatrack', 'k'], ['bench', 'w'], ['plant', 'k']],
    study: [['desk', 'desk'], ['bookshelf', 'w'], ['filecab', 'w'], ['globe', 'k'], ['lamp', 'k'], ['armchair', 'w'], ['mug', 'o']],
    office: [['desk', 'desk'], ['filecab', 'w'], ['filecab', 'w'], ['plant', 'k'], ['bookshelf', 'w'], ['armchair', 'w'], ['mug', 'o']],
    meeting: [['table', 'set'], ['table', 'set'], ['whiteboard', 'w'], ['plant', 'k'], ['watercooler', 'k'], ['mug', 'o'], ['can', 'o']],
    breakroom: [['counter', 'w'], ['counter', 'w'], ['fridge', 'w'], ['vending', 'w'], ['table', 'set'], ['microwave', 'o'], ['kettle', 'o'], ['mug', 'o'], ['can', 'o'], ['bin', 'k']],
    storage: [['shelf', 'w'], ['shelf', 'w'], ['shelf', 'w'], ['crate', 'k'], ['crate', 'k'], ['smallbox', 'c'], ['smallbox', 'c'], ['barrel', 'k'], ['copier', 'w'], ['spool', 'c'], ['bucket', 'c']],
    server: [['shelf', 'w'], ['shelf', 'w'], ['shelf', 'w'], ['filecab', 'w'], ['filecab', 'w'], ['smallbox', 'c'], ['toolbox', 'c']],
    lobby: [['bench', 'w'], ['plant', 'k'], ['plant', 'k'], ['watercooler', 'k'], ['vending', 'w'], ['armchair', 'w'], ['armchair', 'w'], ['ctable', 'c']],
    library: [['bookshelf', 'w'], ['bookshelf', 'w'], ['bookshelf', 'w'], ['bookshelf', 'w'], ['armchair', 'w'], ['globe', 'k'], ['candelabra', 'k'], ['ctable', 'c'], ['lamp', 'k']],
    ballroom: [['piano', 'w'], ['candelabra', 'k'], ['candelabra', 'k'], ['plant', 'k'], ['bench', 'w'], ['grandclock', 'w'], ['plant', 'k']],
    music: [['piano', 'w'], ['armchair', 'w'], ['bookshelf', 'w'], ['plant', 'k'], ['candelabra', 'k'], ['radio', 'c']],
    sitting: [['sofa', 'w'], ['armchair', 'w'], ['armchair', 'w'], ['ctable', 'c'], ['candelabra', 'k'], ['grandclock', 'w'], ['plant', 'k'], ['mug', 'o']],
    barn: [['tractor', 'c'], ['haybale', 'w'], ['haybale', 'w'], ['haybale', 'k'], ['haybale', 'c'], ['wheelbarrow', 'c'], ['barrel', 'k'], ['crate', 'k'], ['bucket', 'c'], ['pumpkin', 'c']],
    open: [],
  };
  const SURF = { table: 1, ctable: 1, desk: 1, counter: 1, drawers: 1, shelf: 1 };

  // cut holes (rects [x1, x2, z1, z2]) out of a rect; returns the pieces left
  function cutRect(rc, holes) {
    let parts = [rc];
    for (const h of holes || []) {
      const next = [];
      for (const [a, b, c, d] of parts) {
        if (h[0] >= b || h[1] <= a || h[2] >= d || h[3] <= c) { next.push([a, b, c, d]); continue; }
        const hx1 = Math.max(a, h[0]), hx2 = Math.min(b, h[1]), hz1 = Math.max(c, h[2]), hz2 = Math.min(d, h[3]);
        if (hz1 > c) next.push([a, b, c, hz1]);
        if (hz2 < d) next.push([a, b, hz2, d]);
        if (hx1 > a) next.push([a, hx1, hz1, hz2]);
        if (hx2 < b) next.push([hx2, b, hz1, hz2]);
      }
      parts = next;
    }
    return parts.filter(p => p[1] - p[0] > .01 && p[3] - p[2] > .01);
  }
  // a box from corner coordinates: x1..x2, z1..z2, bottom y, height h
  function bx(B, x1, x2, z1, z2, y, h, col, flag, kind) { B.push([rd((x1 + x2) / 2), rd(y), rd((z1 + z2) / 2), rd(x2 - x1), rd(h), rd(z2 - z1), col, flag || 0, kind]); }
  // railings (1 m, solid) around a stairwell hole on the floor at y, open on the side the stairs come up ('+x', '-x', '+z', '-z').
  //   kind 'glass': a glass panel with a dark top rail
  function railHole(B, h, y, open, col, kind) {
    const t = .08, c = col || 0x5b3a22;
    const rail = (x1, x2, z1, z2) => {
      if (kind === 'glass') { bx(B, x1, x2, z1, z2, y, .92, 0xa9d3e6, 0, 'none'); bx(B, x1, x2, z1, z2, y + .92, .1, c, 0, 'metal'); }
      else bx(B, x1, x2, z1, z2, y, 1, c, 0, kind || 'wood');
    };
    if (open !== '-x') rail(h[0] - t, h[0], h[2] - (open === '-z' ? 0 : t), h[3] + (open === '+z' ? 0 : t));
    if (open !== '+x') rail(h[1], h[1] + t, h[2] - (open === '-z' ? 0 : t), h[3] + (open === '+z' ? 0 : t));
    if (open !== '-z') rail(h[0], h[1], h[2] - t, h[2]);
    if (open !== '+z') rail(h[0], h[1], h[3], h[3] + t);
  }
  // a solid slab (top at y, thickness t) over rect [x1, x2, z1, z2] with holes cut out
  function slab(B, rc, y, t, holes, col, kind, flag) {
    for (const [a, b, c, d] of cutRect(rc, holes)) B.push([rd((a + b) / 2), rd(y - t), rd((c + d) / 2), rd(b - a), t, rd(d - c), col, flag || 0, kind]);
  }

  // stairs(B, x, y, z, dir, width, rise, steps, colour, kind, run)
  //   a straight flight of solid boxes. x, z: middle of the bottom edge of the first step; y: floor height there.
  //   dir: way up, one of '+x', '-x', '+z', '-z'. width across the flight (>= 1.2). rise per step (default .3),
  //   steps: number of steps, run: depth of each step (default .38). The last step's top is y + rise * steps.
  //   Returns { x1, x2, z1, z2 (footprint), top (height), end: [x, z] middle of the top edge, hole(m, above): rect to cut from
  //   the floor above (lowest thing overhead at 'above', default top - .3, a 'mid' storey's ceiling) so the flight has headroom; m: side margin, default .1 }.
  function stairs(B, x, y, z, dir, width, rise, steps, colour, kind, run) {
    rise = rise || .3; run = run || .38; width = width || 1.3; y = y || 0;
    const ax = dir[1] === 'x', sg = dir[0] === '-' ? -1 : 1, len = steps * run;
    for (let i = 0; i < steps; i++) {
      const c = (i + .5) * run * sg, h = rd(rise * (i + 1));
      ax ? B.push([rd(x + c), rd(y), rd(z), run, h, width, colour, 0, kind]) : B.push([rd(x), rd(y), rd(z + c), width, h, run, colour, 0, kind]);
    }
    const ex = ax ? x + sg * len : x, ez = ax ? z : z + sg * len;
    const x1 = Math.min(x, ex) - (ax ? 0 : width / 2), x2 = Math.max(x, ex) + (ax ? 0 : width / 2);
    const z1 = Math.min(z, ez) - (ax ? width / 2 : 0), z2 = Math.max(z, ez) + (ax ? width / 2 : 0);
    const top = rd(y + rise * steps);
    (B.climbs = B.climbs || []).push([rd(x - (ax ? sg * .6 : 0)), rd(z - (ax ? 0 : sg * .6)), rd(ex + (ax ? sg * .8 : 0)), rd(ez + (ax ? 0 : sg * .8)), top, rd(y)]); // for tests and bots: start, end, top height, base height
    // headroom: the hole starts a little before the first step where the floor above would hit the head
    const hole = (m, above) => {
      m = m === undefined ? .1 : m; above = above === undefined ? top - .3 : above;
      let k = 0; while (k < steps && y + rise * (k + 1) + 1.85 <= above) k++;
      const s0 = Math.max(0, k * run - .45), a = ax ? x + sg * s0 : z + sg * s0, e = ax ? ex : ez;
      const lo = rd(Math.min(a, e)), hi = rd(Math.max(a, e));
      return ax ? [lo, hi, rd(z1 - m), rd(z2 + m)] : [rd(x1 - m), rd(x2 + m), lo, hi];
    };
    return { x1: rd(x1), x2: rd(x2), z1: rd(z1), z2: rd(z2), top, end: [rd(ex), rd(ez)], hole };
  }

  // a building on a grid of rooms. o: {x1, z1, cols, rows, types, H, seed, out: [[side, index, width]], ...}
  //   storeys: y0 floor height (default 0), mid: true when another storey sits on top (walls go up to the slab,
  //   no roof), holes: rects cut out of this storey's floor (stairwells), holesAbove: rects left out of the ceiling,
  //   keep: rects furniture keeps clear of, dm: how far doors keep from wall ends (default 1.8),
  //   noCeil: no ceiling, noRoof: no roof cap. Returns {rooms, x1, x2, z1, z2, H, y0, lights, ceiling, ceilings}.
  //   A storey on top of one with height H starts at y0 + H + .25 (slab .25 thick).
  function building(B, P, o) {
    const r = rng(o.seed || 1), T = .25, H = o.H || 3, Y = o.y0 || 0, dm = o.dm || 1.8;
    const xs = [o.x1], zs = [o.z1];
    o.cols.forEach(w => xs.push(xs[xs.length - 1] + w));
    o.rows.forEach(d => zs.push(zs[zs.length - 1] + d));
    const nc = o.cols.length, nr = o.rows.length, X2 = xs[nc], Z2 = zs[nr];
    const id = (ri, ci) => ri * nc + ci;
    const type = (v) => o.types[Math.floor(v / nc)][v % nc];
    const hub = o.hub || { hall: 1, lobby: 1, open: 1 };
    const merge = o.merge || { open: 1, lobby: 1 };
    // which rooms connect: a random tree, a few extra doors, and halls open to everything
    const conn = new Set(), key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    const seen = new Set([0]), stack = [0];
    while (stack.length) {
      const v = stack[stack.length - 1], ri = Math.floor(v / nc), ci = v % nc;
      const nb = [[ri - 1, ci], [ri + 1, ci], [ri, ci - 1], [ri, ci + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nr && b < nc && !seen.has(id(a, b)));
      if (!nb.length) { stack.pop(); continue; }
      const [a, b] = nb[Math.floor(r() * nb.length)];
      seen.add(id(a, b)); conn.add(key(v, id(a, b))); stack.push(id(a, b));
    }
    const rooms = [];
    for (let ri = 0; ri < nr; ri++) for (let ci = 0; ci < nc; ci++) rooms.push({ x1: xs[ci], x2: xs[ci + 1], z1: zs[ri], z2: zs[ri + 1], type: o.types[ri][ci], doors: [], y: Y });
    const linked = (a, b) => conn.has(key(a, b)) || hub[type(a)] || hub[type(b)] || r() < (o.extra || .3);
    const wc = o.wall || 0xeee6d8;
    // walls between rooms: those along x first, then those along z trimmed where they meet them
    const xw = new Set();
    for (let ri = 0; ri < nr - 1; ri++) for (let ci = 0; ci < nc; ci++) {
      const a = id(ri, ci), b = id(ri + 1, ci);
      if (type(a) === type(b) && merge[type(a)]) continue;
      xw.add((ri + 1) + ',' + ci);
      const x1 = xs[ci], x2 = xs[ci + 1], doors = [];
      if (linked(a, b)) { const dx = rd((x1 + x2) / 2 + (r() - .5) * Math.max(0, x2 - x1 - 2 * dm)); doors.push([dx]); rooms[a].doors.push([dx, zs[ri + 1]]); rooms[b].doors.push([dx, zs[ri + 1]]); }
      seg(B, 'x', zs[ri + 1], x1, x2, doors, H, T, wc, 'plaster', 0, 0, Y);
    }
    for (let ri = 0; ri < nr; ri++) for (let ci = 0; ci < nc - 1; ci++) {
      const a = id(ri, ci), b = id(ri, ci + 1);
      if (type(a) === type(b) && merge[type(a)]) continue;
      const z1 = zs[ri], z2 = zs[ri + 1], doors = [];
      if (linked(a, b)) { const dz = rd((z1 + z2) / 2 + (r() - .5) * Math.max(0, z2 - z1 - 2 * dm)); doors.push([dz]); rooms[a].doors.push([xs[ci + 1], dz]); rooms[b].doors.push([xs[ci + 1], dz]); }
      const t1 = xw.has(ri + ',' + ci) || xw.has(ri + ',' + (ci + 1)) ? T / 2 : 0, t2 = xw.has((ri + 1) + ',' + ci) || xw.has((ri + 1) + ',' + (ci + 1)) ? T / 2 : 0;
      seg(B, 'z', xs[ci + 1], z1 + t1, z2 - t2, doors, H, T, wc, 'plaster', 0, 0, Y);
    }
    // outside walls: brick outside, plaster inside, doors and windows
    const out = { n: [], s: [], w: [], e: [] };
    for (const [side, i, w] of o.out || []) {
      const c = side === 'n' || side === 's' ? (xs[i] + xs[i + 1]) / 2 : (zs[i] + zs[i + 1]) / 2;
      out[side].push([rd(c), w || 1.6]);
      const room = side === 'n' ? rooms[id(0, i)] : side === 's' ? rooms[id(nr - 1, i)] : side === 'w' ? rooms[id(i, 0)] : rooms[id(i, nc - 1)];
      room.doors.push(side === 'n' ? [c, o.z1] : side === 's' ? [c, Z2] : side === 'w' ? [o.x1, c] : [X2, c]);
      room.wide = Math.max(room.wide || 0, w || 1.6);
    }
    const oc = o.outWall || 0xa8553f, ok = o.outKind || 'brick', OH = o.mid ? H + .25 : H + .3;
    seg(B, 'x', o.z1 - .1, o.x1 - .3, X2 + .3, out.n, OH, .2, oc, ok, 0, 0, Y);
    seg(B, 'x', Z2 + .1, o.x1 - .3, X2 + .3, out.s, OH, .2, oc, ok, 0, 0, Y);
    seg(B, 'z', o.x1 - .1, o.z1, Z2, out.w, OH, .2, oc, ok, 0, 0, Y);
    seg(B, 'z', X2 + .1, o.z1, Z2, out.e, OH, .2, oc, ok, 0, 0, Y);
    seg(B, 'x', o.z1 + .01, o.x1 + .02, X2 - .02, out.n, H - .06, .02, wc, 'plaster', 1, 0, Y + .02);
    seg(B, 'x', Z2 - .01, o.x1 + .02, X2 - .02, out.s, H - .06, .02, wc, 'plaster', 1, 0, Y + .02);
    seg(B, 'z', o.x1 + .01, o.z1 + .02, Z2 - .02, out.w, H - .06, .02, wc, 'plaster', 1, 0, Y + .02);
    seg(B, 'z', X2 - .01, o.z1 + .02, Z2 - .02, out.e, H - .06, .02, wc, 'plaster', 1, 0, Y + .02);
    if (!o.mid && !o.noRoof) B.push([rd((o.x1 + X2) / 2), rd(Y + H + .3), rd((o.z1 + Z2) / 2), rd(X2 - o.x1 + .8), .15, rd(Z2 - o.z1 + .8), o.trim || 0x6b6b6b, 1, 'none']);
    const glass = o.glass || 0x9cc9e8;
    const win = (x, z, along) => {
      along === 'x' ? B.push([rd(x), Y + 1.0, z, 1.4, 1.1, .34, glass, 1, 'none'], [rd(x), Y + .94, z, 1.6, .07, .4, 0xf2f2f2, 1, 'none'], [rd(x), Y + 2.1, z, 1.6, .07, .4, 0xf2f2f2, 1, 'none'])
        : B.push([x, Y + 1.0, rd(z), .34, 1.1, 1.4, glass, 1, 'none'], [x, Y + .94, rd(z), .4, .07, 1.6, 0xf2f2f2, 1, 'none'], [x, Y + 2.1, rd(z), .4, .07, 1.6, 0xf2f2f2, 1, 'none']);
    };
    if (!o.noWin) {
      for (let ci = 0; ci < nc; ci++) {
        const c = (xs[ci] + xs[ci + 1]) / 2;
        if (!out.n.some(d => Math.abs(d[0] - c) < 2)) win(c, o.z1 - .05, 'x');
        if (!out.s.some(d => Math.abs(d[0] - c) < 2)) win(c, Z2 + .05, 'x');
      }
      for (let ri = 0; ri < nr; ri++) {
        const c = (zs[ri] + zs[ri + 1]) / 2;
        if (!out.w.some(d => Math.abs(d[0] - c) < 2)) win(o.x1 - .05, c, 'z');
        if (!out.e.some(d => Math.abs(d[0] - c) < 2)) win(X2 + .05, c, 'z');
      }
    }
    // floors and furniture. The ground floor sits .02 above the ground; upper floors are .25 slabs
    const FL = Object.assign({ kitchen: [0xe9e4da, 'tile'], bath: [0xdfe8ee, 'tile'], garage: [0x8d8d8d, 'concrete'], bedroom: [0x8f9fc4, 'carpet'], storage: [0x8d8d8d, 'concrete'], server: [0x7d8590, 'tile'], barn: [0x6e5640, 'wood'], open: [0x7e8aa0, 'carpet'], office: [0x8c94a6, 'carpet'], meeting: [0x8c94a6, 'carpet'], breakroom: [0xe9e4da, 'tile'], lobby: [0xd8d2c8, 'stone'] }, o.floors || {});
    const lights = [], CY = o.mid ? H - .05 : H, inHole = (x, z, hs) => (hs || []).some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3]);
    for (const room of rooms) {
      const [fc, fk] = FL[room.type] || [o.floor || 0xb07d4c, o.floorKind || 'wood'];
      const rc = [room.x1, room.x2, room.z1, room.z2];
      if (Y > 0) slab(B, rc, Y, .25, o.holes, fc, fk);
      else slab(B, rc, .02, .2, o.holes, fc, fk);
      const lx = rd((room.x1 + room.x2) / 2), lz = rd((room.z1 + room.z2) / 2);
      if (!o.noCeil && !inHole(lx, lz, o.holesAbove)) lights.push([lx, rd(Y + CY), lz]);
      furnish(P, room, FURN[room.type] || [], r, T, B, o);
    }
    const ceilings = [];
    if (!o.noCeil) for (const [a, b, c, d] of cutRect([o.x1, X2, o.z1, Z2], o.holesAbove)) ceilings.push([rd(Y + CY), o.ceil || 0xf4efe6, rd(a), rd(b), rd(c), rd(d)]);
    // Optional presentation metadata. Keep it outside the networked map
    // and the seeded furniture plan, including for generators built in Node.
    LM.Art?.recordBuilding?.(B,rooms,[o.x1,X2,o.z1,Z2],Y,H);
    return { rooms, x1: o.x1, x2: X2, z1: o.z1, z2: Z2, H, y0: Y, top: rd(Y + H + .25), lights, ceiling: [rd(Y + CY), o.ceil || 0xf4efe6, o.x1, X2, o.z1, Z2], ceilings };
  }

  function furnish(P, room, list, r, T, B, o) {
    const placed = [], m = T / 2 + .04, y0 = room.y || 0;
    const zones = room.doors.map(([x, z]) => [x - 1.1, x + 1.1, z - 1.3, z + 1.3]).concat(o.keep || [], o.holes || []);
    const free = (a) => a[0] > room.x1 + m - .001 && a[1] < room.x2 - m + .001 && a[2] > room.z1 + m - .001 && a[3] < room.z2 - m + .001
      && !placed.some(p => a[0] < p[1] + .12 && a[1] > p[0] - .12 && a[2] < p[3] + .12 && a[3] > p[2] - .12)
      && !zones.some(p => a[0] < p[1] && a[1] > p[0] && a[2] < p[3] && a[3] > p[2]);
    const ext = (type, q) => { const i = LM.E.propInfo(type); const hx = Math.max(-i.minx, i.maxx), hz = Math.max(-i.minz, i.maxz); return q % 2 ? [hz, hx] : [hx, hz]; };
    const rect = (x, z, hx, hz) => [x - hx, x + hx, z - hz, z + hz];
    const put = (type, x, z, q, y) => { y = y === undefined ? y0 : y; P.push([type, rd(x), rd(z), q, y ? rd(y) : undefined]); };
    if (room.type === 'open') { cubicles(P, room, B, o); return; }
    for (const [type, how] of list) {
      for (let t = 0; t < 40; t++) {
        if (how === 'o') {
          const s = placed.filter(p => SURF[p[4]]);
          if (!s.length) break;
          const p = s[Math.floor(r() * s.length)], i = LM.E.propInfo(p[4]);
          const x = (p[0] + p[1]) / 2 + (r() - .5) * (p[1] - p[0]) * .5, z = (p[2] + p[3]) / 2 + (r() - .5) * (p[3] - p[2]) * .5;
          put(type, x, z, Math.floor(r() * 4), p[5] + i.maxy);
          break;
        }
        let q, x, z, hx, hz;
        if (how === 'w' || how === 'desk') {
          const side = Math.floor(r() * 4);
          q = [0, 1, 2, 3][side];
          [hx, hz] = ext(type, q);
          if (side === 0) { z = room.z1 + m + hz; x = room.x1 + m + hx + r() * (room.x2 - room.x1 - 2 * m - 2 * hx); }
          else if (side === 2) { z = room.z2 - m - hz; x = room.x1 + m + hx + r() * (room.x2 - room.x1 - 2 * m - 2 * hx); }
          else if (side === 1) { x = room.x1 + m + hx; z = room.z1 + m + hz + r() * (room.z2 - room.z1 - 2 * m - 2 * hz); }
          else { x = room.x2 - m - hx; z = room.z1 + m + hz + r() * (room.z2 - room.z1 - 2 * m - 2 * hz); }
        } else if (how === 'k') {
          q = Math.floor(r() * 4);
          [hx, hz] = ext(type, q);
          x = r() < .5 ? room.x1 + m + hx : room.x2 - m - hx;
          z = r() < .5 ? room.z1 + m + hz : room.z2 - m - hz;
        } else {
          q = how === 'set' ? 0 : Math.floor(r() * 4);
          [hx, hz] = ext(type, q);
          const pad = how === 'set' ? 1.2 : .8;
          x = room.x1 + pad + hx + r() * Math.max(0, room.x2 - room.x1 - 2 * pad - 2 * hx);
          z = room.z1 + pad + hz + r() * Math.max(0, room.z2 - room.z1 - 2 * pad - 2 * hz);
        }
        let a = rect(x, z, hx, hz);
        if (how === 'set') a = [x - hx - .75, x + hx + .75, z - hz - .65, z + hz + .65];
        if (how === 'desk') { const nx = [0, 1, 0, -1][q], nz = [1, 0, -1, 0][q]; a = [Math.min(a[0], x + nx * 1.1 - .4), Math.max(a[1], x + nx * 1.1 + .4), Math.min(a[2], z + nz * 1.1 - .4), Math.max(a[3], z + nz * 1.1 + .4)]; }
        if (!free(a)) continue;
        placed.push([...a.slice(0, 4), type, y0]);
        if (how === 'set') {
          put(type, x, z, 0);
          placed[placed.length - 1] = [x - hx, x + hx, z - hz, z + hz, type, y0];
          placed.push([a[0], a[1], a[2], a[3], '_', y0]);
          const cc = o.chair || 'chair';
          put(cc, x - .35, z - .72, 0); put(cc, x + .35, z - .72, 0); put(cc, x - .35, z + .72, 2); put(cc, x + .35, z + .72, 2);
          if (r() < .6) put(cc, x - 1.05, z, 1);
        } else if (how === 'desk') {
          put(type, x, z, q);
          placed[placed.length - 1] = [...rect(x, z, hx, hz), type, y0];
          placed.push([a[0], a[1], a[2], a[3], '_', y0]);
          const nx = [0, 1, 0, -1][q], nz = [1, 0, -1, 0][q];
          put('officechair', x + nx * .8, z + nz * .8, (q + 2) % 4);
          put('computer', x - nx * .18, z - nz * .18, q, y0 + .765);
        } else put(type, x, z, q);
        break;
      }
    }
  }

  // open office: rows of desks split by low walls
  function cubicles(P, room, B, o) {
    const cx = (room.x1 + room.x2) / 2, d = room.z2 - room.z1, y0 = room.y || 0, Y = y0 ? rd(y0) : undefined;
    const keep = (o.keep || []).concat(o.holes || []);
    const pods = d >= 10 ? [room.z1 + d * .28, room.z1 + d * .72] : [(room.z1 + room.z2) / 2];
    for (const pz of pods) {
      if (keep.some(k => cx + 1.9 > k[0] && cx - 1.9 < k[1] && pz + 1.6 > k[2] && pz - 1.6 < k[3])) continue;
      B.push([rd(cx), rd(y0 + (y0 ? 0 : .02)), rd(pz), 3.3, 1.25, .08, 0x9fb3c8, 0, 'panel']);
      for (const s of [-1, 1]) for (const dx of [-.8, .8]) {
        const z = pz + s * .45, q = s < 0 ? 2 : 0;
        P.push(['desk', rd(cx + dx), rd(z), q, Y]);
        P.push(['computer', rd(cx + dx), rd(z - s * -.18), q, rd(y0 + .765)]);
        P.push(['officechair', rd(cx + dx), rd(z + s * .8), s < 0 ? 0 : 2, Y]);
      }
    }
    P.push(['plant', rd(room.x1 + .7), rd(room.z1 + .7), 0, Y]);
  }

  // ---------- Prop Hunt / Murder: Maple Street House ----------
  // two storeys and a loft: ground floor at 0, upstairs at 3.3, loft at 6.6. Stairs in the two halls,
  // plus an outdoor flight from the garden deck up to the upstairs balcony.
  // Keep the outer scenery, with a visible playable boundary shared by navigation and spawns.
  function perimeter(B,x1,x2,z1,z2,color,kind) {
    for (const x of [x1,x2]) B.push([x,0,(z1+z2)/2,.28,1.45,z2-z1,color,0,kind],
      [x,1.45,(z1+z2)/2,.28,16,z2-z1,0,2]);
    for (const z of [z1,z2]) B.push([(x1+x2)/2,0,z,x2-x1,1.45,.28,color,0,kind],
      [(x1+x2)/2,1.45,z,x2-x1,16,.28,0,2]);
    return [x1+.5,x2-.5,z1+.5,z2-.5];
  }
  function house() {
    const B = [], P = [];
    const HX = 38, HZ = 32, H = 3.05, L1 = 3.3, L2 = 6.6, SW = 0x8a6240;
    B.push([0, -.2, 0, HX * 2 + 4, .2, HZ * 2 + 4, 0x5f8f45, 0, 'grass']);
    const cols = [8, 6, 7, 6, 7], rows = [7, 7.5, 9.5];
    // stairs: ground hall up to the first floor, first floor hall up to the loft
    const s1 = stairs(B, -6, .02, -4, '+z', 1.3, .3, 11, SW, 'wood');
    const s2 = stairs(B, 7, L1, 1.5, '-z', 1.3, .3, 11, SW, 'wood');
    const h1 = s1.hole(), h2 = s2.hole();
    const g = building(B, P, {
      x1: -17, z1: -12, cols, rows, seed: 11, H, mid: true, dm: 2.2,
      types: [['garage', 'kitchen', 'dining', 'study', 'bath'], ['storage', 'hall', 'living', 'hall', 'living'], ['living', 'hall', 'dining', 'bath', 'bedroom']],
      out: [['n', 0, 2.8], ['s', 1], ['e', 2], ['n', 2], ['w', 1]], outWall: 0xa8553f, wall: 0xeee3cf,
      holesAbove: [h1], keep: [[s1.x1 - .4, s1.x2 + .4, s1.z1 - 1.3, s1.z2 + 1]],
    });
    const f1 = building(B, P, {
      x1: -17, z1: -12, cols, rows, seed: 12, H, y0: L1, mid: true, dm: 2.2,
      types: [['bedroom', 'bath', 'bedroom', 'study', 'bedroom'], ['bedroom', 'hall', 'living', 'hall', 'bath'], ['bedroom', 'hall', 'bath', 'bedroom', 'study']],
      out: [['e', 0]], outWall: 0xa8553f, wall: 0xe8e0f0, floor: 0x9a7048,
      holes: [h1], holesAbove: [h2], keep: [[h1[0] - .4, h1[1] + .4, h1[2] - .4, h1[3] + 1.4], [s2.x1 - .4, s2.x2 + .4, s2.z1 - .4, s2.z2 + 1.2]],
    });
    railHole(B, h1, L1, '+z');
    // loft under the roof
    const f2 = building(B, P, {
      x1: 1, z1: -10, cols: [4, 4, 4], rows: [4.5, 9.5], seed: 13, H: 2.4, y0: L2, dm: 1.6,
      types: [['storage', 'storage', 'bedroom'], ['storage', 'hall', 'storage']],
      out: [], outWall: 0x8f4a3a, wall: 0xd8c8a8, floor: 0x8a6a48, trim: 0x5a3a2e, ceil: 0xd8c8a8,
      holes: [h2], keep: [[h2[0] - .4, h2[1] + .4, h2[2] - 1.4, h2[3] + .4]],
    });
    railHole(B, h2, L2, '-z');
    // roof around the loft, and a stepped gable look on top of the loft
    slab(B, [-17.3, 17.3, -12.3, 12.3], L2 + .15, .15, [[.75, 13.25, -10.25, 4.25]], 0x5a3a2e, 'tile');
    bx(B, 1.4, 12.6, -9.6, 3.6, L2 + 2.85, .3, 0x6b4034, 1, 'tile'); bx(B, 3, 11, -8, 2, L2 + 3.15, .3, 0x6b4034, 1, 'tile');
    // driveway, front path
    B.push([-13, -.19, -22, 3.6, .2, 19.6, 0x8a8a8a, 1, 'concrete'], [-6, -.19, 22, 1.6, .2, 19.6, 0xb5aa98, 1, 'stone']);
    // garden deck (raised .3) on the east side, steps up to the upstairs balcony
    bx(B, 17.25, 24.5, -11.5, 10.5, 0, .3, 0x9a6a40, 0, 'wood');
    for (const [x, z] of [[24.3, -11.3], [24.3, 10.3], [17.6, 10.3]]) bx(B, x - .1, x + .1, z - .1, z + .1, .3, 1, 0x6b4a33, 0, 'wood');
    bx(B, 24.4, 24.5, -11.4, -2, .3, .9, 0x6b4a33, 0, 'wood'); bx(B, 24.4, 24.5, 1, 10.4, .3, .9, 0x6b4a33, 0, 'wood'); bx(B, 17.6, 24.4, 10.4, 10.5, .3, .9, 0x6b4a33, 0, 'wood');
    // sandbox and vegetable beds in the front garden
    bx(B, 6, 10, 9, 15, 0, .35, 0x8a6240, 0, 'wood'); bx(B, 6.2, 9.8, 9.2, 14.8, .35, .02, 0xe2cf8f, 1, 'dirt');
    for (const x of [-30, -26, -22]) { bx(B, x - 1, x + 1, -2, 6, 0, .4, 0x6b4a33, 0, 'wood'); bx(B, x - .9, x + .9, -1.9, 5.9, .4, .02, 0x4a3a2a, 1, 'dirt'); }
    const s3 = stairs(B, 18.7, .3, -1.8, '-z', 1.3, .3, 10, SW, 'wood');
    bx(B, 17.25, 20, -11.6, s3.end[1], L1 - .25, .25, 0x9a6a40, 0, 'wood');
    bx(B, 19.92, 20, -11.6, s3.end[1], L1, 1, 0x6b4a33, 0, 'wood'); bx(B, 17.25, 20, -11.68, -11.6, L1, 1, 0x6b4a33, 0, 'wood');
    bx(B, 17.25, 18, s3.end[1] - .08, s3.end[1], L1, 1, 0x6b4a33, 0, 'wood');
    for (const z of [-11.4, s3.end[1] + .2]) bx(B, 19.7, 19.9, z - .1, z + .1, .3, L1 - .55, 0x6b4a33, 0, 'wood');
    // garden shed, pool, perimeter fence with invisible walls above
    cabin(B, 31, -22, 6, 5, 'w', 0x6f8a5a);
    B.push([31, -.18, 12, 9, .2, 6, 0x6fb3d9, 1, 'none'], [31, 0, 8.85, 9.6, .3, .3, 0xd9d9d9], [31, 0, 15.15, 9.6, .3, .3, 0xd9d9d9], [26.35, 0, 12, .3, .3, 6, 0xd9d9d9], [35.65, 0, 12, .3, .3, 6, 0xd9d9d9]);
    for (const s of [-1, 1]) {
      B.push([0, 0, s * (HZ + .1), HX * 2 + .4, 1.1, .2, 0xe8e2d4, 0, 'wood'], [s * (HX + .1), 0, 0, .2, 1.1, HZ * 2, 0xe8e2d4, 0, 'wood']);
      B.push([0, 1.1, s * (HZ + .1), HX * 2 + .4, 4, .2, 0, 2], [s * (HX + .1), 1.1, 0, .2, 4, HZ * 2, 0, 2]);
    }
    // hedges and a low wall split the front and back gardens
    B.push([-28, 0, 16, 14, 1.2, 1, 0x3f7a35, 0, 'grass'], [-28, 0, -16, 14, 1.2, 1, 0x3f7a35, 0, 'grass'], [8, 0, 20, 12, .6, .5, 0xb5aa98, 0, 'stone']);
    P.push(['car', -13, -20, 0], ['car', -13, -27, 0], ['mailbox', -3, 30, 0], ['bench', 12, 24, 2], ['umbrella', 21.5, 4, 0, .3], ['chair', 20.4, 2.8, 0, .3], ['chair', 22.6, 5.2, 2, .3], ['chair', 21, 7.5, 1, .3],
      ['plant', 18, -.6, 0, .3], ['ctable', 22, -4, 0, .3], ['armchair', 23.4, -2, 3, .3], ['bucket', 23.6, 9.6, 0, .3],
      ['wheelbarrow', -30, 8, 1], ['bin', -20, -14.5, 0], ['bin', -19.3, -14.5, 0], ['trashbag', -18.6, -14.2, 0], ['ball', 10, 27, 0], ['bucket', -30, 12, 0], ['pumpkin', 4, 25, 0],
      ['barrel', 34, 27, 0], ['crate', 34, 25.8, 0], ['log', -32, -26, 0], ['stump', -29, -27, 0], ['plant', 3, 13.4, 0], ['plant', -9, 13.4, 0], ['hydrant', 36, 30, 0],
      ['toolbox', 29.6, -23.3, 0], ['shelf', 32.9, -22, 1], ['gascan', 29.4, -20.6, 0], ['crate', 32.6, -23.6, 0], ['wheelbarrow', 26, -26, 0], ['spool', 34, -28, 0],
      ['bench', 31, 6.4, 0], ['ball', 8, 12, 0, .37], ['bucket', 7, 10, 0, .37], ['pumpkin', -26, 1, 0, .42], ['pumpkin', -22, 4, 0, .42], ['melon', -30, 3, 0, .42], ['umbrella', 33, 18, 0], ['chair', 34.2, 18.8, 3], ['crate', -34, 2, 0], ['crate', -34, 2.9, 1], ['smallbox', -34, 2.4, 0, .8], ['tire', -33, -6, 0],
      ['plant', 20, -9.8, 0, L1], ['chair', 18.4, -10.4, 1, L1], ['radio', 18.4, -8, 0, L1], ['teddy', 19.3, -6.6, 0, L1]);
    const trees = [[-30, 26, 1.1, 'round'], [30, -29, 1.2, 'round'], [-33, -10, 1, 'round'], [26, 24, 1.15, 'round'], [9, -27, 1, 'round'], [-14, 28, .9, 'round'], [-26, -24, 1.1, 'round'], [36, 0, 1, 'round'], [-35, 22, 1, 'round'], [14, -22, .9, 'round']];
    return {
      title: 'Maple Street House', boxes: B, props: P, trees, bounds: perimeter(B,-25,25,-17,18,0xe8e2d4,'wood'),
      ceilings: [...g.ceilings, ...f1.ceilings, ...f2.ceilings], lights: [...g.lights, ...f1.lights, ...f2.lights], climbs: B.climbs, levels: [0, L1, L2],
      views: [[-6, 1.7, 2.3, 0, -.1], [-7, 5, -1, -.4, -.25], [7, 8.2, 3.5, 0, -.2], [30, 6, 6, 1.2, -.25], [0, 2, 38, 0, -.05]],
      theme: { bg: 0x9fd4ff, sky: [0x4f8fd6, 0xcfe8ff, 0x8aa36a], clouds: 1, fog: [0xcfe8ff, 45, 140], hemi: [0xffffff, 0x8a7a66, .85], sun: [0xfff2dd, .7, [10, 22, 8]], floor: 'grass', leaf: 0x4d8f3c },
    };
  }

  // ---------- Prop Hunt / Murder: Brightside Offices ----------
  // three floors (0, 3.3, 6.6) and a walkable roof (9.9). A stair core in the north-east corner goes all the way up,
  // an atrium with railed balconies opens the middle, and a fire escape climbs the west side to the first floor.
  function office() {
    const B = [], P = [];
    const HX = 40, HZ = 32, H = 3.05, L1 = 3.3, L2 = 6.6, L3 = 9.9, SC = 0x6f7d8c;
    B.push([0, -.2, 0, HX * 2 + 4, .2, HZ * 2 + 4, 0x8d8d8d, 0, 'concrete']);
    const cols = [9, 8, 9, 9, 9], rows = [8, 12, 8], x1 = -22, z1 = -14;
    const s1 = stairs(B, 14.5, .02, -12.5, '+x', 1.3, .3, 11, SC, 'metal');
    const s2 = stairs(B, 21, L1, -10.4, '-x', 1.3, .3, 11, SC, 'metal');
    const s3 = stairs(B, 14.5, L2, -12.5, '+x', 1.3, .3, 11, SC, 'metal');
    const h1 = s1.hole(), h2 = s2.hole(), h3 = s3.hole(), atr = [-8, 8, -3.5, 3.5];
    const common = { x1, z1, cols, rows, H, mid: true, dm: 2.2, outWall: 0x6f7d8c, outKind: 'panel', wall: 0xe8ecef, chair: 'officechair', extra: .45,
      floors: { bath: [0xdfe8ee, 'tile'], hall: [0x9aa3ad, 'tile'] }, floor: 0x8c94a6, floorKind: 'carpet', glass: 0x7fb0d0 };
    const g = building(B, P, Object.assign({}, common, {
      seed: 23, types: [['meeting', 'breakroom', 'bath', 'office', 'hall'], ['open', 'lobby', 'lobby', 'lobby', 'open'], ['office', 'lobby', 'meeting', 'server', 'storage']],
      out: [['s', 1, 2.8], ['s', 3], ['n', 1], ['w', 1], ['e', 2, 2.8]], holesAbove: [atr, h1], keep: [[s1.x1 - 1.3, s1.x2 + .4, s1.z1 - .4, s1.z2 + .4]],
    }));
    const f1 = building(B, P, Object.assign({}, common, {
      seed: 24, y0: L1, types: [['meeting', 'office', 'bath', 'office', 'hall'], ['open', 'open', 'open', 'open', 'open'], ['office', 'study', 'meeting', 'breakroom', 'storage']],
      out: [['w', 1]], holes: [atr, h1], holesAbove: [atr, h2], keep: [[h1[0] - .4, h1[1] + 1.8, h1[2] - .4, h1[3] + .4], [s2.x1 - .4, s2.x2 + 1.2, s2.z1 - .4, s2.z2 + .4]],
    }));
    const f2 = building(B, P, Object.assign({}, common, {
      seed: 25, y0: L2, types: [['office', 'meeting', 'bath', 'study', 'hall'], ['open', 'open', 'open', 'open', 'open'], ['meeting', 'office', 'office', 'server', 'breakroom']],
      holes: [atr, h2], holesAbove: [h3], keep: [[h2[0] - 1.8, h2[1] + .4, h2[2] - .4, h2[3] + .4], [s3.x1 - 1.3, s3.x2 + .4, s3.z1 - .4, s3.z2 + .4]],
    }));
    railHole(B, atr, L1, null, 0x37414a, 'glass'); railHole(B, atr, L2, null, 0x37414a, 'glass');
    railHole(B, h1, L1, '+x', 0x37414a); railHole(B, h2, L2, '-x', 0x37414a); railHole(B, h3, L3, '+x', 0x37414a);
    // roof: slab, parapet, stair hut, skylight over the atrium, plant on top
    const X2 = 22, Z2 = 14;
    slab(B, [x1, X2, z1, Z2], L3, .25, [h3], 0x9a9a94, 'concrete');
    bx(B, x1 - .2, X2 + .2, z1 - .2, z1, L3, 1.1, 0x5a6672, 0, 'panel'); bx(B, x1 - .2, X2 + .2, Z2, Z2 + .2, L3, 1.1, 0x5a6672, 0, 'panel');
    bx(B, x1 - .2, x1, z1, Z2, L3, 1.1, 0x5a6672, 0, 'panel'); bx(B, X2, X2 + .2, z1, Z2, L3, 1.1, 0x5a6672, 0, 'panel');
    bx(B, x1 - .2, X2 + .2, z1 - .2, z1, L3 + 1.1, 3, 0, 2); bx(B, x1 - .2, X2 + .2, Z2, Z2 + .2, L3 + 1.1, 3, 0, 2);
    bx(B, x1 - .2, x1, z1, Z2, L3 + 1.1, 3, 0, 2); bx(B, X2, X2 + .2, z1, Z2, L3 + 1.1, 3, 0, 2);
    bx(B, 14.25, 14.5, z1, -10.745, L3, 2.6, 0x8a96a3, 0, 'panel'); bx(B, 21.5, 21.75, z1, -10.745, L3, 2.6, 0x8a96a3, 0, 'panel');
    seg(B, 'x', -10.62, 14.25, 21.75, [[20]], 2.6, .25, 0x8a96a3, 'panel', 0, 1.4, L3);
    bx(B, 14, 22, -14.2, -10.3, L3 + 2.6, .2, 0x37414a, 0, 'metal');
    bx(B, -7.8, 7.8, -3.3, 3.3, L3, .1, 0x8fc4e0, 0, 'none'); bx(B, -8.2, 8.2, -3.7, 3.7, L3, .05, 0x37414a, 1, 'metal');
    bx(B, -16, -10, -9, -7, L3, .5, 0x6e5640, 0, 'stone'); bx(B, -15.9, -10.1, -8.9, -7.1, L3 + .5, .02, 0x3f6b35, 1, 'grass');
    for (const [x, z] of [[-18, 9], [-14, 9], [10, 9]]) bx(B, x - 1.2, x + 1.2, z - 1.2, z + 1.2, L3, 1.4, 0xa0a7ad, 0, 'metal');
    // fire escape on the west side up to the first floor
    const s4 = stairs(B, -23.6, 0, 5.4, '-z', 1.3, .3, 11, 0x37414a, 'metal');
    bx(B, -24.5, x1 - .2, -2, s4.end[1], L1 - .2, .2, 0x37414a, 0, 'metal');
    bx(B, -24.58, -24.5, -2, s4.end[1] + .1, L1, 1, 0x2b2f3a, 0, 'metal'); bx(B, -24.5, x1 - .2, -2.08, -2, L1, 1, 0x2b2f3a, 0, 'metal');
    bx(B, -24.4, -24.2, -1.9, -1.7, 0, L1 - .2, 0x2b2f3a, 0, 'metal');
    // car park, planters, bike shelter, loading bay
    for (let i = 0; i < 9; i++) B.push([-24 + i * 4.5, -.19, 24, .12, .2, 4.6, 0xffffff, 1, 'none']);
    for (let i = 0; i < 6; i++) B.push([-30 + i * 4.5, -.19, -24, .12, .2, 4.6, 0xffffff, 1, 'none']);
    B.push([0, 0, 18, 30, .6, 1.2, 0x6e5640, 0, 'stone'], [0, .6, 18, 29.6, .02, 1, 0x3f6b35, 1, 'grass']);
    B.push([28, 0, -6, 6, 1.2, 10, 0x7d8590, 0, 'concrete']);
    for (const z of [-10.4, -1.6]) B.push([24.6, 0, z, .7, .3, 1.3, 0x7d8590, 0, 'concrete']);
    bx(B, 30, 34, 4, 12, 2.4, .15, 0x37414a, 1, 'metal'); for (const [x, z] of [[30.2, 4.2], [33.8, 4.2], [30.2, 11.8], [33.8, 11.8]]) bx(B, x - .08, x + .08, z - .08, z + .08, 0, 2.4, 0x2b2f3a, 0, 'metal');
    for (const s of [-1, 1]) B.push([0, 0, s * (HZ + .2), HX * 2, 4, .4, 0, 2], [s * (HX + .2), 0, 0, .4, 4, HZ * 2, 0, 2], [0, 0, s * (HZ + .2), HX * 2, .7, .4, 0x3f6b35, 0, 'grass'], [s * (HX + .2), 0, 0, .4, .7, HZ * 2, 0x3f6b35, 0, 'grass']);
    P.push(['car', -24, 24.2, 0], ['car', -15, 24, 0], ['car', 3, 24.4, 2], ['car', 12, 24, 0], ['car', -25.5, -24, 2], ['car', -12, -24.2, 0], ['barrier', 22, 19, 0], ['barrier', 24, 19, 0], ['hydrant', 26, 16, 0],
      ['bench', -10, 16.5, 0], ['bench', 10, 16.5, 0], ['dumpster', 34, -14, 1], ['trashbag', 32.5, -15.5, 0], ['trashbag', 32.8, -12.8, 0], ['cone', 16, 29, 0], ['cone', 17, 30, 0], ['plant', -24, 16, 0], ['plant', 24, 16.5, 0],
      ['pallet', 28, -9, 0, 1.2], ['crate', 28, -9, 0, 1.34], ['crate', 28.5, -4, 1, 1.2], ['smallbox', 27.4, -2.4, 0, 1.2], ['spool', 33, -6, 0], ['barrel', 36, -1, 0], ['barrel', 36.6, -.4, 0],
      ['bench', 32, 6, 0], ['bench', 32, 10, 2], ['tire', 35.5, 8, 0], ['bin', -26, 2, 0], ['gascan', -25.2, -3, 0],
      ['acunit', -18, 9, 0, L3 + 1.4], ['plant', -13, -8, 0, L3 + .52], ['bench', -4, 8, 0, L3], ['umbrella', 4, 8, 0, L3], ['chair', 5, 9, 3, L3], ['chair', 3, 7, 1, L3], ['crate', 18, 8, 0, L3], ['crate', 18.9, 8, 1, L3], ['barrel', -20, -12, 0, L3], ['cone', 10, -8, 0, L3], ['radio', 4, 7.6, 0, L3 + .76]);
    const trees = [[-36, -28, 1, 'round'], [36, -28, 1, 'round'], [-36, 28, 1, 'round'], [36, 28, 1.1, 'round'], [-34, 0, 1, 'round'], [34, 18, .95, 'round'], [-30, 14, .9, 'round'], [20, -26, 1, 'round']];
    return {
      title: 'Brightside Offices', boxes: B, props: P, trees, bounds: perimeter(B,-28,32,-19,20,0x3f6b35,'grass'),
      ceilings: [...g.ceilings, ...f1.ceilings, ...f2.ceilings], lights: [...g.lights, ...f1.lights, ...f2.lights], climbs: B.climbs, levels: [0, L1, L2, L3],
      views: [[0, 1.7, 5.5, 0, .25], [0, 5, 6, 0, -.3], [17, 11.8, -2, .6, -.35], [-30, 5, 10, -.9, -.1]],
      theme: { bg: 0xb5d6f2, sky: [0x3f7ec9, 0xd6e8f7, 0x9aa0a6], clouds: 1, fog: [0xd6e8f7, 45, 140], hemi: [0xffffff, 0x7a7f86, .95], sun: [0xffffff, .6, [-12, 24, 10]], floor: 'concrete', leaf: 0x4d8f3c },
    };
  }

  // ---------- Prop Hunt / Murder: Ravenhill Manor (dusk) ----------
  // a double-height great hall with an imperial staircase up to a railed gallery and the bedroom floor (3.9),
  // balconies over the porch and the west lawn, and a tower in the north-east corner with a lookout on top (7.8).
  function manor() {
    const B = [], P = [];
    const HX = 44, HZ = 36, H = 3.65, L1 = 3.9, L2 = 7.8, ST = 0x6b4428, SK = 'wood', RC = 0x2a2420;
    B.push([0, -.2, 0, HX * 2 + 4, .2, HZ * 2 + 4, 0x3e5a34, 0, 'grass']);
    const cols = [9, 8, 10, 8, 9], rows = [10, 11, 9], x1 = -22, z1 = -15;
    // imperial staircase: one wide flight to a landing, then two flights out to the gallery on either side
    const sc = stairs(B, 0, .02, 3.4, '-z', 3, .3, 7, ST, SK, .4);
    bx(B, -5.2, 5.2, -1.2, .6, .02, 2.08, ST, 0, SK);
    const se = stairs(B, 5.2, 2.1, -.3, '+x', 1.8, .3, 6, ST, SK, .4), sw = stairs(B, -5.2, 2.1, -.3, '-x', 1.8, .3, 6, ST, SK, .4);
    bx(B, 5.2, 7.6, -1.2, .6, .02, 2.08, 0x5a3a22, 0, SK); bx(B, -7.6, -5.2, -1.2, .6, .02, 2.08, 0x5a3a22, 0, SK);
    const hall = [-7.6, 7.6, -1.5, 3.5];
    const g = building(B, P, {
      x1, z1, cols, rows, seed: 41, H, mid: true, dm: 2.2,
      types: [['library', 'dining', 'ballroom', 'kitchen', 'storage'], ['study', 'hall', 'hall', 'hall', 'sitting'], ['music', 'sitting', 'lobby', 'dining', 'bath']],
      out: [['s', 2, 2.8], ['n', 2], ['w', 1], ['e', 0], ['n', 4]], outWall: 0x7d7468, outKind: 'stone', wall: 0xd9cbb0, trim: RC,
      floor: 0x6b4428, floorKind: 'wood', floors: { lobby: [0xcfc6b8, 'tile'], hall: [0xcfc6b8, 'tile'], ballroom: [0xc8b08a, 'wood'] }, glass: 0xffc77a, ceil: 0xe8dcc6, merge: { hall: 1, open: 1 },
      holesAbove: [hall], keep: [[-8.6, 8.6, -2.2, 4.6]],
    });
    const u = building(B, P, {
      x1, z1, cols, rows, seed: 42, H, y0: L1, dm: 2.2,
      types: [['bedroom', 'bath', 'library', 'bedroom', 'study'], ['bedroom', 'hall', 'hall', 'hall', 'bedroom'], ['bedroom', 'bath', 'sitting', 'bedroom', 'bedroom']],
      out: [['s', 2], ['w', 1], ['e', 0]], outWall: 0x7d7468, outKind: 'stone', wall: 0xcfc0a8, trim: RC,
      floor: 0x6b4428, floorKind: 'wood', floors: { hall: [0x7a2e2e, 'carpet'] }, glass: 0xffc77a, ceil: 0xe8dcc6, merge: { hall: 1, open: 1 },
      holes: [hall], keep: [[-9, 9, -2.5, 4.5]],
    });
    // gallery rails, open where the two flights arrive
    bx(B, hall[0], hall[1], hall[2] - .1, hall[2], L1, 1, RC, 0, SK); bx(B, hall[0], hall[1], hall[3], hall[3] + .1, L1, 1, RC, 0, SK);
    for (const s of [-1, 1]) { bx(B, s * 7.6 - (s > 0 ? 0 : .1), s * 7.6 + (s > 0 ? .1 : 0), -1.6, -1.2, L1, 1, RC, 0, SK); bx(B, s * 7.6 - (s > 0 ? 0 : .1), s * 7.6 + (s > 0 ? .1 : 0), .6, 3.6, L1, 1, RC, 0, SK); }
    // chandelier
    bx(B, -.05, .05, .95, 1.05, 6.4, 1.15, 0xd4af37, 1, 'none'); bx(B, -1.2, 1.2, -.2, 2.2, 6.3, .1, 0xd4af37, 1, 'none'); bx(B, -.9, .9, .1, 1.9, 6.1, .2, 0xffe2a8, 1, 'none');
    // stepped roof over the house
    bx(B, -21, 21, -14, 14, L1 + H + .45, .4, 0x3a3236, 1, 'tile'); bx(B, -18, 18, -11, 11, L1 + H + .85, .4, 0x3a3236, 1, 'tile'); bx(B, -14, 14, -7, 7, L1 + H + 1.25, .4, 0x3a3236, 1, 'tile');
    // porch with a balcony on top, and a balcony on the west side
    bx(B, -4.5, 4.5, 15.2, 18.5, L1 - .25, .25, 0x8a8478, 0, 'stone');
    for (const x of [-4.2, -1.6, 1.6, 4.2]) bx(B, x - .2, x + .2, 18.1, 18.5, 0, L1 - .25, 0xd8d0c0, 0, 'stone');
    bx(B, -4.5, 4.5, 18.4, 18.5, L1, 1, 0xd8d0c0, 0, 'stone'); bx(B, -4.5, -4.4, 15.2, 18.4, L1, 1, 0xd8d0c0, 0, 'stone'); bx(B, 4.4, 4.5, 15.2, 18.4, L1, 1, 0xd8d0c0, 0, 'stone');
    bx(B, -25.5, -22.2, -3, 3, L1 - .25, .25, 0x8a8478, 0, 'stone'); bx(B, -25.5, -25.4, -3, 3, L1, 1, 0xd8d0c0, 0, 'stone'); bx(B, -25.4, -22.2, -3, -2.9, L1, 1, 0xd8d0c0, 0, 'stone'); bx(B, -25.4, -22.2, 2.9, 3, L1, 1, 0xd8d0c0, 0, 'stone');
    for (const z of [-2.7, 2.7]) bx(B, -25.3, -24.9, z - .2, z + .2, 0, L1 - .25, 0xd8d0c0, 0, 'stone');
    B.push([0, -.18, 16.8, 4, .2, 3.2, 0xb7ab97, 1, 'stone']);
    // tower: ground room, a room at 3.9 with a flight up to the lookout at 7.8
    const TC = 0x6f665b, tx1 = 22.2, tx2 = 29.25, tz1 = -13.25, tz2 = -6.75;
    slab(B, [tx1, tx2, tz1, tz2], .02, .2, [], 0x8d8d8d, 'stone');
    const st = stairs(B, 28.4, L1, -7.6, '-z', 1.3, .3, 13, ST, SK, .35), th = st.hole(.1, L2 - .5);
    slab(B, [tx1, tx2, tz1, tz2], L1, .25, [], 0x6b4428, 'wood');
    slab(B, [tx1, tx2, tz1, tz2], L2, .25, [th], 0x8a8478, 'stone');
    railHole(B, th, L2, '-z', RC, 'stone');
    bx(B, tx2, tx2 + .25, tz1 - .25, tz2 + .25, 0, L2 + 1.1, TC, 0, 'stone');
    bx(B, tx1 - .2, tx2, tz1 - .25, tz1, 0, L2 + 1.1, TC, 0, 'stone');
    seg(B, 'x', tz2 + .125, tx1 - .2, tx2, [[25]], L2 + 1.1, .25, TC, 'stone');
    bx(B, tx1, tx1 + .25, tz1, tz2, L2, 1.1, TC, 0, 'stone');
    for (let i = 0; i < 4; i++) { const x = tx1 + .6 + i * 1.95; bx(B, x - .4, x + .4, tz1 - .25, tz1, L2 + 1.1, .45, TC, 1, 'stone'); bx(B, x - .4, x + .4, tz2, tz2 + .25, L2 + 1.1, .45, TC, 1, 'stone'); }
    bx(B, tx1 - .2, tx2 + .25, tz1 - .25, tz1, L2 + 1.1, 3, 0, 2); bx(B, tx1 - .2, tx2 + .25, tz2, tz2 + .25, L2 + 1.1, 3, 0, 2); bx(B, tx1, tx1 + .25, tz1, tz2, L2 + 1.1, 3, 0, 2); bx(B, tx2, tx2 + .25, tz1, tz2, L2 + 1.1, 3, 0, 2);
    for (const [x, z] of [[tx2 + .14, -10], [25.7, tz1 - .14]]) for (const y of [1.2, L1 + 1.2]) B.push([x, y, z, x > tx2 ? .34 : 1, 1.2, x > tx2 ? 1 : .34, 0xffc77a, 1, 'none']);
    // garden: path, fountain, hedges, gazebo on a mound, hedge maze behind the house, boundary wall
    B.push([0, -.18, 27, 3, .2, 17, 0xb7ab97, 1, 'stone']);
    for (const s of [-1, 1]) {
      B.push([s * 9, 0, 22, 12, 1.3, 1, 0x2f5a2a, 0, 'grass'], [s * 9, 0, 30, 12, 1.3, 1, 0x2f5a2a, 0, 'grass'], [s * 36, 0, 0, 1, 1.4, 50, 0x2f5a2a, 0, 'grass']);
      B.push([0, 0, s * (HZ + .25), HX * 2, 2.2, .5, 0x5b5248, 0, 'stone'], [s * (HX + .25), 0, 0, .5, 2.2, HZ * 2, 0x5b5248, 0, 'stone']);
      B.push([0, 2.2, s * (HZ + .25), HX * 2, 4, .5, 0, 2], [s * (HX + .25), 2.2, 0, .5, 4, HZ * 2, 0, 2]);
    }
    B.push([0, 0, 26, 4, .5, 4, 0x9a9184, 0, 'stone'], [0, .5, 26, .6, 1.6, .6, 0x9a9184, 0, 'stone'], [0, .35, 26, 3.4, .16, 3.4, 0x4f8fb5, 1, 'none']);
    // gazebo: raised floor with two steps, posts and a roof
    bx(B, -33, -25, 20, 28, 0, .3, 0x9a9184, 0, 'stone'); bx(B, -32.5, -25.5, 20.5, 27.5, .3, .3, 0xb0a696, 0, 'stone');
    for (const [x, z] of [[-32.3, 20.7], [-25.7, 20.7], [-32.3, 27.3], [-25.7, 27.3]]) bx(B, x - .15, x + .15, z - .15, z + .15, .6, 2.6, 0xe8e0d0, 0, 'stone');
    bx(B, -33.2, -24.8, 19.8, 28.2, 3.2, .2, 0x3a3236, 1, 'tile'); bx(B, -31.5, -26.5, 21.5, 26.5, 3.4, .3, 0x3a3236, 1, 'tile');
    const r = rng(4141);
    for (let gx = -24; gx <= 24; gx += 4) for (let gz = -34; gz <= -22; gz += 4) {
      if (gx === 0 && gz === -22) continue;
      if (r() < .55) bx(B, gx, gx + 4, gz - .5, gz + .5, 0, 1.9, 0x2f5a2a, 0, 'grass');
      if (r() < .45 && gz < -22) bx(B, gx - .5, gx + .5, gz + .5, gz + 3.5, 0, 1.9, 0x2f5a2a, 0, 'grass');
    }
    P.push(['bench', -5, 20, 2], ['bench', 5, 20, 2], ['candelabra', -3, 19.6, 0], ['plant', -14, 19, 0], ['plant', 14, 19, 0], ['wheelbarrow', -30, -20, 0], ['pumpkin', -29, -18, 0], ['pumpkin', -28, -18.5, 0],
      ['stump', 34, -28, 0], ['log', 32, -30, 1], ['crate', -40, 30, 0], ['barrel', 40, 32, 0], ['umbrella', 20, 26, 0], ['chair', 19, 27.2, 2], ['chair', 21.2, 25, 0],
      ['bench', -29, 22, 0, .6], ['ctable', -29, 24.5, 0, .6], ['candelabra', -31.5, 26.5, 0, .6], ['armchair', -26.5, 25.5, 3, .6],
      ['bench', -2, -24, 0], ['globe', 6, -30, 0], ['pumpkin', -10, -26, 0], ['plant', 14, -30, 0], ['stump', -18, -32, 0],
      ['crate', 24, -12, 0], ['crate', 24, -11, 1], ['barrel', 23.4, -8, 0], ['barrel', 24.1, -7.6, 0], ['bookshelf', 26, -12.7, 0, L1], ['armchair', 24, -8, 1, L1], ['candelabra', 23, -12.6, 0, L1], ['globe', 25.6, -8, 0, L1],
      ['bench', 24, -11, 1, L2], ['crate', 24, -7.6, 0, L2], ['plant', 0, 17.8, 0, L1], ['chair', -2.5, 16.5, 2, L1], ['chair', 2.5, 16.5, 2, L1], ['plant', -24.6, -2.4, 0, L1], ['bench', -24.6, 0, 1, L1]);
    const trees = [[-38, -32, 1.2], [38, -32, 1.25], [-39, 10, 1.1], [40, 12, 1.2], [-30, -30, 1], [36, -18, 1.05], [-40, -8, 1], [40, -4, 1.1], [30, 30, 1.1], [-40, 30, 1], [16, 32, 1]];
    return {
      title: 'Ravenhill Manor', boxes: B, props: P, trees, bounds: perimeter(B,-31,31,-21,23,0x2f5a2a,'grass'),
      ceilings: [...g.ceilings, ...u.ceilings], lights: [...g.lights, ...u.lights], lamps: [[-6, 26.5, 2.4], [6, 26.5, 2.4], [0, 1, 6.6], [-17, 0, 3.2], [-29, 24, 3], [25.7, -10, L2 + 2], [0, 15.6, L1 + 2.4]],
      climbs: B.climbs, levels: [0, L1, L2],
      views: [[0, 1.7, 5.6, 0, .15], [-10, 6, 4.5, -.6, -.35], [26, 9.5, -8, .6, -.3], [0, 6, 40, 0, -.1], [-20, 2, 24, -.6, -.05]],
      theme: { phong: 1, bg: 0x3b2c4a, sky: [0x1d1838, 0xd9825b, 0x2d2a35], stars: 1, fog: [0x5b3f52, 25, 95], hemi: [0xffd9b8, 0x3a3046, .75], sun: [0xff9a5c, .55, [-25, 10, 18]], floor: 'grass', leaf: 0x2f4a2c, leaf2: 0x355a33 },
    };
  }

  // ---------- Guess Who: Sunset Rooftop ----------
  // the main roof (0) with a sunken terrace (-3), a raised deck (1.5), an upper roof (3) and a tall block (6)
  // joined by stairs, a landing and a railed catwalk from the upper roof over to the tall block.
  function roof() {
    const B = [], P = [];
    const SX = 28, SZ = 24, SC = 0x6c7884, RL = 0x3a3f46;
    const T = [14, SX, 4, SZ];
    slab(B, [-SX, SX, -SZ, SZ], 0, .2, [T], 0x8f8f8f, 'concrete');
    bx(B, -3.5, 3.5, -3.5, 3.5, 0, .02, 0xc94f3d, 1, 'tile');
    for (const s of [-1, 1]) {
      bx(B, -SX - .5, SX + .5, s > 0 ? SZ : -SZ - .5, s > 0 ? SZ + .5 : -SZ, -3.2, 4.3, 0xb9b0a3, 0, 'brick');
      bx(B, s > 0 ? SX : -SX - .5, s > 0 ? SX + .5 : -SX, -SZ, SZ, -3.2, 4.3, 0xb9b0a3, 0, 'brick');
      bx(B, -SX - .5, SX + .5, s > 0 ? SZ : -SZ - .5, s > 0 ? SZ + .5 : -SZ, 1.1, 11, 0, 2);
      bx(B, s > 0 ? SX : -SX - .5, s > 0 ? SX + .5 : -SX, -SZ, SZ, 1.1, 11, 0, 2);
    }
    // skylight block in the middle with steps on all sides
    B.push([0, 0, 0, 6, 1.0, 6, 0x7f8c99, 0, 'metal']);
    for (const s of [-1, 1]) B.push([0, 0, s * 3.75, 2, .33, .5, SC], [0, 0, s * 3.25, 2, .66, .5, SC], [s * 3.75, 0, 0, .5, .33, 2, SC], [s * 3.25, 0, 0, .5, .66, 2, SC]);
    // upper roof (3.0) in the north-west with two flights up
    bx(B, -SX, -10, -SZ, -8, 0, 2.8, 0xb5a48f, 0, 'brick'); bx(B, -SX, -10, -SZ, -8, 2.8, .2, 0x9a9a94, 0, 'concrete');
    stairs(B, -14, 0, -4.2, '-z', 1.6, .3, 10, SC, 'metal');
    stairs(B, -6.2, 0, -20, '-x', 1.6, .3, 10, SC, 'metal');
    bx(B, -10.1, -10, -17, -8, 3, 1, RL, 0, 'metal'); bx(B, -10.1, -10, -24, -20.8, 3, 1, RL, 0, 'metal'); bx(B, -28, -14.8, -8.1, -8, 3, 1, RL, 0, 'metal'); bx(B, -13.2, -10.1, -8.1, -8, 3, 1, RL, 0, 'metal');
    // tall block (6.0) in the north-east: a landing at 3.0, then a second flight and a pad at 6.0
    bx(B, 10, SX, -SZ, -12, 0, 5.8, 0x9f8f7d, 0, 'brick'); bx(B, 10, SX, -SZ, -12, 5.8, .2, 0x9a9a94, 0, 'concrete');
    stairs(B, 11.6, 0, -6.2, '-z', 1.6, .3, 10, SC, 'metal');
    bx(B, 10.8, 14.2, -12, -10, 0, 2.8, 0xa89880, 0, 'brick'); bx(B, 10.8, 14.2, -12, -10, 2.8, .2, 0x9a9a94, 0, 'concrete');
    stairs(B, 14.2, 3, -11.2, '+x', 1.6, .3, 10, SC, 'metal'); bx(B, 14.2, 18, -12, -10.4, 0, 3, 0x8a7a66, 0, 'brick');
    bx(B, 18, 20, -12, -10, 0, 5.8, 0xa89880, 0, 'brick'); bx(B, 18, 20, -12, -10, 5.8, .2, 0x9a9a94, 0, 'concrete');
    bx(B, 14.2, 18, -10.4, -10.34, 3, 1, RL, 0, 'metal'); bx(B, 12.4, 14.2, -10.06, -10, 3, 1, RL, 0, 'metal'); bx(B, 10.74, 10.8, -12, -10, 3, 1, RL, 0, 'metal');
    bx(B, 10, 10.1, -SZ, -20.8, 6, 1, RL, 0, 'metal'); bx(B, 10, 10.1, -19.2, -12.1, 6, 1, RL, 0, 'metal'); bx(B, 10, 18, -12.1, -12, 6, 1, RL, 0, 'metal'); bx(B, 20, SX, -12.1, -12, 6, 1, RL, 0, 'metal');
    bx(B, 19.94, 20, -12, -10, 6, 1, RL, 0, 'metal'); bx(B, 18.06, 19.94, -10.06, -10, 6, 1, RL, 0, 'metal');
    // from the upper roof a flight to the catwalk (6.0) that crosses over to the tall block
    stairs(B, -17.8, 3, -20, '+x', 1.4, .3, 10, SC, 'metal');
    bx(B, -14, 10, -20.7, -19.3, 5.8, .2, 0x5d6a77, 0, 'metal');
    bx(B, -14, 10, -20.76, -20.7, 6, 1, RL, 0, 'metal'); bx(B, -14, 10, -19.3, -19.24, 6, 1, RL, 0, 'metal');
    for (const x of [-2, 5]) bx(B, x - .2, x + .2, -20.2, -19.8, 0, 5.8, 0x5d6a77, 0, 'metal');
    // raised deck (1.5) in the south-west
    bx(B, -26, -12, 8, 22, 0, 1.5, 0x8a6240, 0, 'wood');
    stairs(B, -10.1, 0, 15, '-x', 2, .3, 5, 0x7a5230, 'wood'); stairs(B, -20, 0, 6.1, '+z', 2, .3, 5, 0x7a5230, 'wood');
    bx(B, -26, -12, 21.9, 22, 1.5, 1, 0x6b4a33, 0, 'wood'); bx(B, -26, -25.9, 8, 21.9, 1.5, 1, 0x6b4a33, 0, 'wood');
    // sunken terrace (-3) in the south-east, two flights down, rails along the edge above
    slab(B, T, -3, .2, [], 0x8a6a52, 'wood');
    bx(B, 14, 14.25, 4, SZ, -3, 3, 0xb9b0a3, 0, 'brick'); bx(B, 14.25, SX, 4, 4.25, -3, 3, 0xb9b0a3, 0, 'brick');
    stairs(B, 17.8 + .25, -3, 18, '-x', 1.6, .3, 10, SC, 'metal'); stairs(B, 24, -3, 7.8 + .25, '-z', 1.6, .3, 10, SC, 'metal');
    bx(B, 13.94, 14, 4, 17.2, 0, 1, RL, 0, 'metal'); bx(B, 13.94, 14, 18.8, SZ, 0, 1, RL, 0, 'metal'); bx(B, 14, 23.2, 3.94, 4, 0, 1, RL, 0, 'metal'); bx(B, 24.8, SX, 3.94, 4, 0, 1, RL, 0, 'metal');
    bx(B, 22, 26, 14, 20, -3, .6, 0xd9d9d9, 0, 'tile'); bx(B, 22.3, 25.7, 14.3, 19.7, -2.4, .03, 0x6fc3e0, 1, 'none');
    bx(B, 15, 19, 22, 23.5, -3, .6, 0x6e5640, 0, 'stone'); bx(B, 15.1, 18.9, 22.1, 23.4, -2.4, .02, 0x3f6b35, 1, 'grass');
    // water tower on the tall block, huts, pipes, vents, billboard
    for (const [x, z] of [[23, -19], [25, -19], [23, -21], [25, -21]]) B.push([x, 6, z, .3, 4, .3, 0x5d4a3a, 0, 'wood']);
    B.push([24, 10, -20, 3.4, 3, 3.4, 0x7a5a3e, 1, 'wood'], [24, 13, -20, 3.8, .3, 3.8, 0x4a3a2e, 1, 'wood']);
    B.push([4, 0, 14, 4, 2.8, 3.4, 0xb5a48f, 0, 'brick'], [4, 0, 12.28, 1.2, 2.1, .04, 0x5a4636, 1, 'none'], [-4, 0, -14, 3.4, 2.8, 4, 0xb5a48f, 0, 'brick']);
    for (const [x, z] of [[-6.5, -6.5], [6.5, 6.5], [-6.5, 6.5], [6.5, -6.5]]) B.push([x, 0, z, .7, 2.6, .7, 0xd8d0c3, 0, 'concrete']);
    B.push([0, 0, -10, 3, .6, 2, 0x8fd3ff, 0, 'none'], [-4, 0, 20, 3, .6, 2, 0x8fd3ff, 0, 'none'], [8, 0, -3, 2, .6, 3, 0x8fd3ff, 0, 'none']);
    B.push([-27, 0, -1, .5, .5, 12, 0x6f8090, 0, 'metal'], [-27, .5, -6.8, .5, 1.6, .5, 0x6f8090, 0, 'metal'], [0, 0, 23, 14, .5, .5, 0x6f8090, 0, 'metal']);
    B.push([4, 0, -6, 1.2, 1.2, 1.2, 0xa0a7ad, 0, 'metal'], [-4, 0, 9, 1.2, 1.2, 1.2, 0xa0a7ad, 0, 'metal'], [16, 0, 2, 1.2, 1.2, 1.2, 0xa0a7ad, 0, 'metal'], [-16, 3, -14, 1.2, 1.2, 1.2, 0xa0a7ad, 0, 'metal']);
    B.push([0, 1.1, 23.6, .3, 4, .3, 0x333333, 0, 'metal'], [-6, 1.1, 23.6, .3, 4, .3, 0x333333], [6, 1.1, 23.6, .3, 4, .3, 0x333333], [0, 4.8, 23.7, 14, 3.6, .2, 0xf2c14e, 1, 'panel'], [0, 5.6, 23.55, 9, 1.6, .05, 0xd9483b, 1, 'none']);
    const r = rng(7);
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * Math.PI * 2, d = 62 + r() * 40, w = 7 + r() * 11, h = 8 + r() * 44;
      B.push([rd(Math.cos(a) * d), -40, rd(Math.sin(a) * d), rd(w), rd(h + 40), rd(w), [0x8c7aa8, 0xa98fb0, 0x7d6f99, 0xc49aa6][i % 4], 1, 'panel']);
    }
    P.push(['acunit', -9, -2, 0], ['acunit', 9, 10, 0], ['acunit', 12, 0, 1], ['acunit', -22, -12, 0, 3], ['acunit', 14, -22, 1, 6], ['crate', 3, 18, 0], ['crate', 3.9, 18, 0], ['crate', 3.4, 18, 0, .8],
      ['crate', -3, -18, 1], ['crate', -3.9, -18.2, 0], ['barrel', 22, -6, 0], ['barrel', 22.6, -5.4, 0], ['barrel', 22, -4.7, 0], ['pallet', -8, 3, 0], ['crate', -8, 3, 0, .14],
      ['cone', 6, -3, 0], ['cone', 6, 3, 0], ['bucket', -20, 2, 0], ['smallbox', 20, -2, 0], ['tire', -24, -2, 1], ['spool', 8, -14, 0], ['gascan', 11, 19, 0],
      ['umbrella', -19, 15, 0, 1.5], ['chair', -20, 16, 1, 1.5], ['chair', -18, 14, 3, 1.5], ['plant', -25, 9, 0, 1.5], ['radio', -14, 20, 0, 1.5], ['sofa', -22, 20.8, 2, 1.5], ['ctable', -22, 19, 0, 1.5],
      ['bench', 17, 10, 0, -3], ['plant', 15, 5, 0, -3], ['umbrella', 19, 14, 0, -3], ['chair', 20, 15, 1, -3], ['bin', 27, 6, 0, -3], ['ball', 20, 20, 0, -3], ['crate', 27, 23, 0, -3], ['barrel', 26, 10, 0, -3],
      ['crate', -24, -20, 0, 3], ['crate', -24, -19.1, 1, 3], ['barrel', -26, -15, 0, 3], ['spool', -20, -10, 0, 3], ['cone', -12, -12, 0, 3], ['smallbox', -27, -22, 0, 3],
      ['crate', 15, -16, 0, 6], ['barrel', 26, -14, 0, 6], ['tire', 19, -22, 0, 6], ['radio', 12, -13, 0, 6], ['bucket', 11, -15, 0, 6]);
    const spawns = [];
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; spawns.push([rd(Math.cos(a) * 10.5), rd(Math.sin(a) * 9.5)]); }
    return {
      title: 'Sunset Rooftop', boxes: B, props: P, spawns, bounds: [-SX + .3, SX - .3, -SZ + .3, SZ - .3], climbs: B.climbs, levels: [-3, 0, 1.5, 3, 6],
      views: [[0, 2, 20, 0, -.05], [-20, 8, -2, -.9, -.3], [20, 4, 10, .5, -.3], [0, 30, 40, 0, -.6]],
      theme: { bg: 0xffb98a, sky: [0x5a4a8a, 0xffb07a, 0x7d6f99], clouds: 'low', cloudColor: 0xffd2b0, fog: [0xffc59a, 50, 170], hemi: [0xffe6cc, 0x6a5a7a, .85], sun: [0xffcf99, .85, [-20, 14, -10]], floor: 'concrete' },
    };
  }

  // ---------- Guess Who: Dockside Yard ----------
  // container stacks you climb by stairs (tops at 2.7 and 5.4), a railed bridge between the east and west stacks,
  // and a two-storey yard office (upper floor 3.3) with an outside stair, a balcony and a catwalk to the north stack.
  function yard() {
    const B = [], P = [];
    const S = 38, SC = 0xd9a22b, RL = 0x3a3a3a;
    B.push([0, -.2, 0, S * 2 + 2, .2, S * 2 + 2, 0x8a8a84, 0, 'concrete']);
    const cols = [0xb3392f, 0x2f6fb3, 0x3c8f4a, 0xd98a2b, 0x6b4f9e, 0x8a8f96];
    const r = rng(17);
    // a container: body and a walkable lid, 2.7 tall in all (nine .3 steps)
    const cont = (x, z, rot, y, c) => {
      const w = rot ? 2.4 : 6, d = rot ? 6 : 2.4;
      c = c === undefined ? cols[Math.floor(r() * cols.length)] : c;
      B.push([x, y || 0, z, w, 2.62, d, c, 0, 'metal'], [x, rd((y || 0) + 2.62), z, w, .08, d, 0x333333, 0, 'none']);
    };
    // loose containers, one or two high
    [[-24, -14, 0, 2], [24, -16, 0, 1], [30, -12, 1, 2], [18, -26, 0, 1], [24, -31, 1, 1], [6, -14, 0, 2], [-12, -14, 0, 1], [6, -18, 0, 1], [-28, -6, 1, 1],
      [30, -1, 1, 1], [-18, -4, 0, 1], [18, -6, 0, 2], [-20, 24, 0, 2], [-8, 30, 1, 1], [8, 26, 0, 1], [8, 28.4, 0, 1], [22, 22, 1, 2], [30, 31, 0, 1], [-30, 30, 1, 1], [0, 18, 1, 1], [-32, 18, 0, 1], [14, 34, 0, 1]]
      .forEach(([x, z, rot, n]) => { cont(x, z, rot, 0); if (n > 1) cont(x, z, rot, 2.7); });
    // east and west stacks: a 3 x 2 floor at 2.7 with two more on top (5.4), stairs from the ground and up to the top
    for (const s of [-1, 1]) {
      for (const x of [15, 21, 27]) for (const z of [5.8, 8.2]) cont(s * x, z, 0, 0);
      for (const x of [21, 27]) cont(s * x, 7, 0, 2.7);
      stairs(B, s * 13, 0, 1.18, '+z', 1.2, .3, 9, SC, 'metal');
      stairs(B, s * 28, 0, 12.82, '-z', 1.2, .3, 9, SC, 'metal');
      stairs(B, s * 14.58, 2.7, 7, s > 0 ? '+x' : '-x', 1.2, .3, 9, SC, 'metal');
    }
    // bridge between the stacks
    bx(B, -12, 12, 6.4, 7.6, 2.5, .2, 0x5d6a77, 0, 'metal');
    bx(B, -12, 12, 6.34, 6.4, 2.7, 1, RL, 0, 'metal'); bx(B, -12, 12, 7.6, 7.66, 2.7, 1, RL, 0, 'metal');
    for (const x of [-6, 6]) bx(B, x - .2, x + .2, 6.8, 7.2, 0, 2.5, 0x5d6a77, 0, 'metal');
    // north stack next to the office
    for (const x of [-11, -5]) for (const z of [-28.8, -26.4]) cont(x, z, 0, 0);
    cont(-5, -27.6, 0, 2.7);
    stairs(B, 1.42, 0, -29.4, '-x', 1.2, .3, 9, SC, 'metal');
    stairs(B, -11.42, 2.7, -27.6, '+x', 1.2, .3, 9, SC, 'metal');
    // yard office: two storeys, outside stair to a balcony, catwalk from the upper floor to the north stack
    const o1 = building(B, P, { x1: -36, z1: -36, cols: [6, 6, 6], rows: [5, 5], seed: 31, H: 3.05, mid: true, dm: 1.7,
      types: [['storage', 'storage', 'server'], ['office', 'hall', 'breakroom']], out: [['s', 0], ['e', 0]], outWall: 0x8a96a3, outKind: 'panel', wall: 0xe8ecef, chair: 'officechair', floor: 0x8d8d8d, floorKind: 'concrete' });
    const o2 = building(B, P, { x1: -36, z1: -36, cols: [6, 6, 6], rows: [5, 5], seed: 32, H: 3.05, y0: 3.3, dm: 1.7,
      types: [['office', 'meeting', 'office'], ['breakroom', 'office', 'storage']], out: [['s', 0], ['e', 1]], outWall: 0x8a96a3, outKind: 'panel', wall: 0xeef0e8, trim: 0x37414a, chair: 'officechair' });
    bx(B, -36, -28, -25.8, -24.4, 3.05, .25, 0x5d6a77, 0, 'metal');
    bx(B, -36, -28, -24.46, -24.4, 3.3, 1, RL, 0, 'metal'); bx(B, -36.06, -36, -25.8, -24.4, 3.3, 1, RL, 0, 'metal');
    for (const x of [-35.8, -30.5]) bx(B, x - .1, x + .1, -24.7, -24.5, 0, 3.05, RL, 0, 'metal');
    stairs(B, -23.82, 0, -25.1, '-x', 1.3, .3, 11, SC, 'metal');
    bx(B, -17.8, -14, -29.2, -27.8, 3.1, .2, 0x5d6a77, 0, 'metal');
    bx(B, -17.8, -14, -29.26, -29.2, 3.3, 1, RL, 0, 'metal'); bx(B, -17.8, -14, -27.8, -27.74, 3.3, 1, RL, 0, 'metal');
    stairs(B, -13.24, 2.7, -28.5, '-x', 1.4, .3, 2, SC, 'metal');
    // crane legs and beam
    for (const [x, z] of [[-4, -36], [6, -36], [-4, 36], [6, 36]]) B.push([x, 0, z, .8, 14, .8, 0xd9a22b, 0, 'metal']);
    B.push([-4, 14, 0, .8, .8, 73, 0xd9a22b, 1, 'metal'], [6, 14, 0, .8, .8, 73, 0xd9a22b, 1, 'metal'], [1, 14.6, 0, 11, .6, 1.4, 0xd9a22b, 1, 'metal'], [1, 12, 0, 2.6, 2.6, 6.2, 0x8a8f96, 1, 'metal']);
    // water on two sides, low barrier and invisible walls
    B.push([0, -1.2, S + 14, 190, .2, 26, 0x2c6a8f, 1, 'none'], [S + 14, -1.2, 0, 26, .2, 190, 0x2c6a8f, 1, 'none']);
    for (const s of [-1, 1]) B.push([0, 0, s * (S + .3), S * 2 + 1, 1, .4, 0xe0c341, 0, 'metal'], [s * (S + .3), 0, 0, .4, 1, S * 2 + .2, 0xe0c341, 0, 'metal'], [0, 1, s * (S + .3), S * 2 + 1, 9, .4, 0, 2], [s * (S + .3), 1, 0, .4, 9, S * 2 + .2, 0, 2]);
    P.push(['spool', 0, 0, 0], ['spool', 2, 1.5, 1], ['pallet', -12, 2, 0], ['crate', -12, 2, 0, .14], ['crate', -12.6, 3.1, 1], ['barrel', 8, 12, 0], ['barrel', 8.7, 12.4, 0], ['barrel', 8.3, 13.1, 0],
      ['cone', -2, -20, 0], ['cone', 2, -20, 0], ['cone', 6, -21, 0], ['barrier', 12, -8, 1], ['barrier', 12, -6.2, 1], ['tire', -24, -24, 0], ['tire', -24, -22, 0], ['dumpster', 34, 16, 1], ['crate', -34, 34, 0], ['crate', -33.1, 34, 0],
      ['pallet', 28, -34, 0], ['smallbox', 14, -2, 0], ['gascan', 15, -1.8, 0], ['bucket', -16, 14, 0], ['tractor', 30, 22, 2], ['car', -26, 12, 0], ['car', -30, -20, 1], ['toolbox', 4, -8, 0],
      ['crate', 22, 6, 0, 2.7], ['crate', 25, 8.6, 1, 2.7], ['barrel', 16, 8.8, 0, 2.7], ['spool', 26, 7, 0, 5.4], ['cone', 20, 7.6, 0, 5.4],
      ['crate', -16, 8.6, 0, 2.7], ['barrel', -25, 5.4, 0, 2.7], ['smallbox', -21, 8.8, 0, 2.7], ['tire', -26, 7, 0, 5.4], ['crate', -20, 7, 0, 5.4],
      ['pallet', -9, -27, 0, 2.7], ['crate', -9, -27, 0, 2.84], ['barrel', -13, -29.6, 0, 2.7], ['gascan', -4, -28, 0, 5.4],
      ['bench', -32, -24.9, 0, 3.3], ['plant', -35.4, -25.2, 0, 3.3], ['bin', -28.6, -25.3, 0, 3.3]);
    return {
      title: 'Dockside Yard', boxes: B, props: P, bounds: perimeter(B,-37,33.5,-37,20,0xe0c341,'metal'), ceilings: [...o1.ceilings, ...o2.ceilings], lights: [...o1.lights, ...o2.lights],
      climbs: B.climbs, levels: [0, 2.7, 3.3, 5.4],
      views: [[0, 4.4, 12, 0, -.15], [-30, 4, -18, .5, -.15], [30, 9, 20, .7, -.35], [0, 40, 52, 0, -.7]],
      theme: { bg: 0xa9c7d9, sky: [0x5e8fb8, 0xdbe7ee, 0x4f7a95], clouds: 1, fog: [0xdbe7ee, 55, 180], hemi: [0xffffff, 0x7a7466, .85], sun: [0xfff4e0, .75, [15, 20, -10]], floor: 'concrete' },
    };
  }

  // ---------- Guess Who: Market Square ----------
  // a market around a fountain; walk-in shops with flats above on both sides, joined by long balconies (3.3)
  // with stairs at each end; broad steps up to the town hall terrace (1.5) and stairs to its roof (4.8); a stage.
  function plaza() {
    const B = [], P = [], trees = [];
    const S = 38, SC = 0xa89e8e, RL = 0x3a3330;
    B.push([0, -.2, 0, S * 2 + 30, .2, S * 2 + 30, 0xc9bca6, 0, 'stone']);
    // fountain
    B.push([0, 0, 0, 9, .6, 9, 0xa89e8e, 0, 'stone'], [0, .45, 0, 8.2, .1, 8.2, 0x4f8fb5, 1, 'none'], [0, 0, 0, 1.4, 2.4, 1.4, 0xa89e8e, 0, 'stone'], [0, 2.4, 0, 2.8, .3, 2.8, 0xa89e8e, 0, 'stone']);
    // building fronts around the outside (scenery)
    const fr = [0xd98a6b, 0xe8c27a, 0x9fb8c9, 0xc9a0b8, 0xa8c48a, 0xe0d2b4];
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
      const h = 8 + (i * 37 % 5), p = -S - 1.5 + i * 7.6;
      B.push([rd(p), 0, s * (S + 2), 7.6, h, 4, fr[(i + (s > 0 ? 3 : 0)) % fr.length], 0, 'brick'], [s * (S + 2), 0, rd(p), 4, h + .7, 7.6, fr[(i + 1) % fr.length], 0, 'brick']);
    }
    // shops with flats above, two on each side, and a long balcony in front of the flats
    const blds = [];
    for (const s of [-1, 1]) {
      for (const [z1, seed] of [[-26, 51], [4, 53]]) {
        const x1 = s < 0 ? -S : 28, side = s < 0 ? 'e' : 'w';
        const c1 = fr[(seed + (s > 0 ? 2 : 0)) % fr.length];
        blds.push(building(B, P, { x1, z1, cols: [5, 5], rows: [8, 8, 8], seed: seed + (s > 0 ? 10 : 0), H: 3.05, mid: true, dm: 1.8,
          types: s < 0 ? [['storage', 'kitchen'], ['living', 'dining'], ['storage', 'kitchen']] : [['kitchen', 'storage'], ['dining', 'living'], ['kitchen', 'storage']],
          out: [[side, 0, 2.4], [side, 2, 2.4], [side, 1]], outWall: c1, wall: 0xf0e6d6, floor: 0x9a7048 }));
        blds.push(building(B, P, { x1, z1, cols: [5, 5], rows: [8, 8, 8], seed: seed + 1 + (s > 0 ? 10 : 0), H: 3.05, y0: 3.3, dm: 1.8,
          types: [['bedroom', 'bedroom'], ['living', 'bath'], ['bedroom', 'study']], out: [[side, 0], [side, 1], [side, 2]], outWall: c1, wall: 0xe8e0f0, trim: 0x6b4a3a }));
      }
      const bxa = s < 0 ? -27.8 : 25.6, bxb = s < 0 ? -25.6 : 27.8, ex = s < 0 ? -25.6 : 25.6;
      bx(B, bxa, bxb, -26, 28, 3.05, .25, 0x8a8478, 0, 'stone');
      bx(B, ex - (s < 0 ? 0 : .08), ex + (s < 0 ? .08 : 0), -26, 28, 3.3, 1, RL, 0, 'metal');
      for (let z = -25.5; z < 28; z += 6.7) bx(B, ex - (s < 0 ? .3 : 0), ex + (s < 0 ? 0 : .3), z, z + .3, 0, 3.05, 0x8a8478, 0, 'stone');
      stairs(B, s * 26.75, 0, -30.18, '+z', 1.3, .3, 11, SC, 'stone');
      stairs(B, s * 26.75, 0, 32.18, '-z', 1.3, .3, 11, SC, 'stone');
      for (const z of [-20, -12, -4, 10, 18, 26]) bx(B, bxa, bxb, z - 1.6, z + 1.6, 3.3 + 2.5, .1, [0xd9483b, 0x2f6fb3, 0x3c8f4a][Math.abs(z) % 3], 1, 'none');
    }
    // town hall terrace (1.5) with broad steps, the hall on it, and stairs to its roof (4.8)
    slab(B, [-14, 14, -S, -26], 1.5, 1.5, [[-12, 12, -S, -30]], 0xb7ab97, 'stone');
    bx(B, -12, 12, -S, -30, 0, 1.25, 0x8a8478, 0, 'stone');
    stairs(B, 0, 0, -24.1, '-z', 28, .3, 5, SC, 'stone');
    const th = building(B, P, { x1: -12, z1: -S, cols: [8, 8, 8], rows: [8], seed: 57, H: 3.05, y0: 1.5, mid: true, dm: 2,
      types: [['library', 'lobby', 'meeting']], out: [['s', 0], ['s', 1, 2.4], ['s', 2]], outWall: 0xe0d6c4, outKind: 'stone', wall: 0xf2ead8, glass: 0x9cc9e8 });
    slab(B, [-12, 12, -S, -30], 4.8, .25, [], 0x9a9184, 'stone');
    for (const s of [-1, 1]) {
      stairs(B, s * 13.5, 1.5, -26, '-z', 1.3, .3, 11, SC, 'stone');
      bx(B, s > 0 ? 12.2 : -14.2, s > 0 ? 14.2 : -12.2, -32, -30.18, 1.5, 3.3, 0xb7ab97, 0, 'stone');
      bx(B, s > 0 ? 14.2 : -14.28, s > 0 ? 14.28 : -14.2, -32, -30.18, 4.8, 1, RL, 0, 'metal');
      bx(B, s > 0 ? 12 : -12.2, s > 0 ? 12.2 : -12, -37.8, -32, 4.8, 1, 0xe0d6c4, 0, 'stone');
    }
    bx(B, -12.2, 12.2, -30.2, -30, 4.8, 1, 0xe0d6c4, 0, 'stone');
    bx(B, -2, 2, -30.6, -30.2, 4.8, 2.4, 0xf2c14e, 1, 'panel'); bx(B, -.08, .08, -30.4, -30.2, 7.2, 1.6, 0x555555, 1, 'metal');
    // stage in the south with steps at the front and sides, a back wall and a frame
    bx(B, -8, 8, 26, 32, 0, 1.2, 0x7a5230, 0, 'wood');
    stairs(B, 0, 0, 24.48, '+z', 4, .3, 4, 0x6b4a33, 'wood'); stairs(B, -9.52, 0, 30, '+x', 1.4, .3, 4, 0x6b4a33, 'wood'); stairs(B, 9.52, 0, 30, '-x', 1.4, .3, 4, 0x6b4a33, 'wood');
    bx(B, -8, 8, 32, 32.3, 0, 5, 0x5b3a22, 0, 'wood'); bx(B, -6, 6, 31.95, 32, 1.6, 2.6, 0x8a2c24, 1, 'none');
    for (const x of [-7.8, 7.8]) bx(B, x - .15, x + .15, 26.1, 26.4, 1.2, 3.8, 0x333333, 0, 'metal');
    bx(B, -8, 8, 26, 26.5, 5, .3, 0x333333, 1, 'metal');
    // market stalls with striped roofs
    const stall = (x, z, rot, c) => {
      const w = rot ? 2.2 : 3.6, d = rot ? 3.6 : 2.2;
      B.push([x, 0, z, w, .95, d, 0x8a6240, 0, 'wood']);
      for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.push([rd(x + ax * (w / 2 - .1)), .95, rd(z + az * (d / 2 - .1)), .1, 1.55, .1, 0x5b3a22, 0, 'wood']);
      B.push([x, 2.5, z, w + .6, .12, d + .6, c, 1, 'none']);
    };
    [[-14, -12, 0, 0xd9483b], [-8, -18, 1, 0x2f6fb3], [10, -16, 0, 0x3c8f4a], [16, -8, 1, 0xd98a2b], [14, 12, 0, 0x6b4f9e], [-14, 14, 1, 0xd9483b], [-18, 2, 1, 0x3c8f4a], [4, 18, 0, 0x2f6fb3], [18, 2, 1, 0xd9483b], [-4, -18, 0, 0x6b4f9e], [-8, 20, 0, 0xd98a2b]].forEach(([x, z, r, c]) => stall(x, z, r, c));
    for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [-22, -20], [22, -20], [-22, 22], [22, 22], [-20, -32], [20, -32]]) trees.push([x, z, .9, 'round']);
    for (const [x, z] of [[-11, 0], [11, 0], [0, -11], [0, 11], [-22, -9], [22, 9], [-22, 9], [22, -9]]) B.push([x, 0, z, .14, 3.2, .14, 0x2b2b2b, 0, 'metal'], [x, 3.2, z, .4, .3, .4, 0xfff1c2, 1, 'none']);
    P.push(['fruitcrate', -14, -10.4, 0], ['fruitcrate', -13.4, -13.6, 0], ['fruitcrate', 10, -14.4, 0], ['melon', 9.4, -17.4, 0], ['melon', 10.6, -17.5, 0], ['fruitcrate', 16, -5.8, 1], ['crate', 14, 10, 0],
      ['bench', -5, -6.5, 2], ['bench', 5, 6.5, 0], ['bench', -6.5, 5, 1], ['bench', 6.5, -5, 3], ['umbrella', 22, -2, 0], ['umbrella', 22, 4, 0], ['chair', 23, -3, 1], ['chair', 21, -1, 3], ['chair', 23, 5, 1],
      ['bin', -10, -2, 0], ['bin', 10, 2, 0], ['hydrant', -24, 34, 0], ['mailbox', 24, -24, 0], ['barrel', -30, 1, 0], ['barrel', -30.6, 1.6, 0], ['pumpkin', -14, 15.6, 0], ['smallbox', 4, 16, 0], ['dumpster', 33, 1, 0], ['trashbag', 31, 0, 0],
      ['plant', -26, 6, 0], ['plant', 26, -8, 0], ['cone', -2, 35, 0], ['wheelbarrow', -22, 18, 1], ['ball', 8, 24, 0], ['can', -5.2, -6.5, 0, .48],
      ['crate', -5, 34, 0], ['crate', -4.1, 34, 0], ['crate', -4.6, 34, 0, .8], ['spool', 5, 35, 0], ['radio', 0, 30, 0, 1.2], ['lamp', -6, 30.8, 0, 1.2], ['lamp', 6, 30.8, 0, 1.2], ['chair', -3, 28, 2, 1.2], ['chair', 3, 28, 2, 1.2], ['piano', 5, 30.8, 2, 1.2],
      ['bench', -8, -28, 0, 1.5], ['bench', 8, -28, 0, 1.5], ['plant', -13, -27, 0, 1.5], ['plant', 13, -27, 0, 1.5], ['umbrella', -6, -34, 0, 4.8], ['chair', -5, -33, 3, 4.8], ['plant', 8, -36, 0, 4.8], ['acunit', 3, -36.6, 0, 4.8],
      ['plant', -26.6, -20, 0, 3.3], ['chair', -26.6, -8, 1, 3.3], ['bin', -26.6, 14, 0, 3.3], ['plant', 26.6, -16, 0, 3.3], ['bench', 26.7, 6, 3, 3.3], ['plant', 26.6, 22, 0, 3.3]);
    const spawns = [];
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; spawns.push([rd(Math.cos(a) * 8.6), rd(Math.sin(a) * 8.6)]); }
    return {
      title: 'Market Square', boxes: B, props: P, trees, spawns, bounds: [-S + .3, S - .3, -S + .3, S - .3],
      ceilings: [].concat(...blds.map(b => b.ceilings), th.ceilings), lights: [].concat(...blds.map(b => b.lights), th.lights), climbs: B.climbs, levels: [0, 1.2, 1.5, 3.3, 4.8],
      views: [[0, 2, 24, 0, -.05], [-26.6, 5.2, 26, 0, -.15], [0, 7, -24, 0, -.3], [0, 40, 50, 0, -.7]],
      theme: { bg: 0xa9d4f5, sky: [0x3f86d6, 0xdff0ff, 0xc9bca6], clouds: 1, fog: [0xdff0ff, 60, 180], hemi: [0xffffff, 0x9a8a72, .85], sun: [0xfff2dd, .75, [12, 24, 6]], floor: 'stone', leaf: 0x4d8f3c },
    };
  }

  // a small cabin for the night maps
  // door: the walls with a doorway, one letter each. Generator cabins need two, or the Slasher can hold the only way out.
  function cabin(B, cx, cz, w, d, door, col) {
    const H = 2.6, T = .25, x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2;
    B.push([cx, -.18, cz, w, .2, d, 0x5e4632, 1, 'wood']);
    seg(B, 'x', z1, x1, x2, door.includes('n') ? [[cx]] : [], H, T, col, 'wood');
    seg(B, 'x', z2, x1, x2, door.includes('s') ? [[cx]] : [], H, T, col, 'wood');
    seg(B, 'z', x1, z1, z2, door.includes('w') ? [[cz]] : [], H, T, col, 'wood');
    seg(B, 'z', x2, z1, z2, door.includes('e') ? [[cz]] : [], H, T, col, 'wood');
    B.push([cx, H, cz, w + .6, .3, d + .6, 0x3a2d24, 1, 'wood'], [cx, H + .3, cz, w - 1, .4, d - 1, 0x31261f, 1, 'wood']);
  }
  function forest(trees, n, seed, box, clear) {
    const r = rng(seed);
    let tries = 0;
    while (trees.length < n && tries++ < 4000) {
      const x = box[0] + r() * (box[1] - box[0]), z = box[2] + r() * (box[3] - box[2]);
      if (clear.some(c => x > c[0] - 2 && x < c[1] + 2 && z > c[2] - 2 && z < c[3] + 2)) continue;
      if (trees.some(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 < 9)) continue;
      trees.push([rd(x), rd(z), rd(.85 + r() * .45)]);
    }
  }
  // a low hill of stacked layers .3 high (each layer steps in by 'step'): mound(B, x, z, r, levels, colour, kind, step)
  //   returns the rect it covers. Trees always stand at y 0, so keep them off hills.
  function mound(B, x, z, r, levels, col, kind, step) {
    step = step || 1.3;
    for (let i = 0; i < levels; i++) { const h = r - i * step; if (h < .8) break; bx(B, x - h, x + h, z - h * .85, z + h * .85, i * .3, .3, col, 0, kind || 'grass'); }
    return [x - r, x + r, z - r * .85, z + r * .85];
  }
  // a lookout: platform at 6.0 on four legs, reached by a flight to a landing at 3.0 and a second flight up.
  //   watchtower(B, tx, tz, colour): platform centred on tx, tz; the stairs go off to +x and +z. Returns the rect it covers.
  function watchtower(B, tx, tz, col) {
    const W = col || 0x5a4632, R = 0x3a2d24;
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(B, tx + ax * 1.8 - .15, tx + ax * 1.8 + .15, tz + az * 1.8 - .15, tz + az * 1.8 + .15, 0, 5.8, W, 0, 'wood');
    bx(B, tx - 1.95, tx + 1.95, tz - 1.95, tz + 1.95, 5.8, .2, W, 0, 'wood');
    bx(B, tx - 1.95, tx + 1.95, tz - 1.95, tz - 1.87, 6, 1.05, R, 0, 'wood'); bx(B, tx - 1.95, tx - 1.87, tz - 1.87, tz + 1.95, 6, 1.05, R, 0, 'wood'); bx(B, tx + 1.87, tx + 1.95, tz - 1.87, tz + 1.95, 6, 1.05, R, 0, 'wood');
    bx(B, tx - 1.87, tx - .65, tz + 1.87, tz + 1.95, 6, 1.05, R, 0, 'wood'); bx(B, tx + .65, tx + 1.87, tz + 1.87, tz + 1.95, 6, 1.05, R, 0, 'wood');
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(B, tx + ax * 1.8 - .08, tx + ax * 1.8 + .08, tz + az * 1.8 - .08, tz + az * 1.8 + .08, 7.05, 1.4, W, 1, 'wood');
    bx(B, tx - 2.3, tx + 2.3, tz - 2.3, tz + 2.3, 8.45, .2, R, 1, 'wood'); bx(B, tx - 1.4, tx + 1.4, tz - 1.4, tz + 1.4, 8.65, .3, R, 1, 'wood');
    bx(B, tx - .7, tx + .7, tz + 5.75, tz + 7.05, 0, 3, W, 0, 'wood');
    stairs(B, tx, 3, tz + 5.75, '-z', 1.2, .3, 10, W, 'wood'); bx(B, tx - .6, tx + .6, tz + 1.95, tz + 5.75, 0, 3, R, 0, 'wood');
    stairs(B, tx + 4.5, 0, tz + 6.4, '-x', 1.2, .3, 10, W, 'wood');
    return [tx - 2.3, tx + 4.6, tz - 2.3, tz + 7.1];
  }
  function fence(B, S, F, gateZ, laneLen) {
    const start=B.length;
    B.push([rd(-(2.5 + S - .15) / 2), 0, gateZ, rd(S - 2.65), 3, .3, F, 0, 'wood']);
    B.push([rd((2.5 + S - .15) / 2), 0, gateZ, rd(S - 2.65), 3, .3, F, 0, 'wood']);
    B.push([-S, 0, rd((gateZ + S) / 2), .3, 3, S - gateZ + .3, F, 0, 'wood'], [S, 0, rd((gateZ + S) / 2), .3, 3, S - gateZ + .3, F, 0, 'wood']);
    B.push([-2.7, 3, gateZ, .5, .6, .5, 0x6b4b2a, 1, 'wood'], [2.7, 3, gateZ, .5, .6, .5, 0x6b4b2a, 1, 'wood']);
    const mid = gateZ - laneLen / 2;
    B.push([0, -.18, mid, 5.3, .2, laneLen, 0x4a4a4a, 0, 'dirt'], [-2.65, 0, rd(mid - .075), .3, 3, laneLen - .15, F, 0, 'wood'], [2.65, 0, rd(mid - .075), .3, 3, laneLen - .15, F, 0, 'wood'], [0, 0, gateZ - laneLen, 5, 3, .3, F, 0, 'wood']);
    B.push([0, 0, gateZ - laneLen + .3, 3, 1.4, .1, 0x2fa84f, 1, 'none']);
    // Mirror the gate opening, posts and escape lane across the yard.
    for (const box of B.slice(start)) if (box[2] < 0) {
      const copy=box.slice(); copy[2]=-box[2]; B.push(copy);
    }
  }


  // ---------- Slasher: chase cover ----------
  // Linked corners and crossing routes for survivor chases. Each entry is [kind, x, z, quarterTurns]:
  //   window  a wall with a sill to vault          pallet  two walls with a pallet between them
  //   pen     a window wall and a pallet wall, facing each other across a yard
  //   hut     a roofed room: open doorway, window, and a pallet in the third wall
  // Openings are recorded in D.vaults and D.pallets as [x, z, turned]. Returns the rects covered, for forest().
  const LOOP_SIZE = { window: [8.2, 7.6], pallet: [8.2, 7.2], pen: [9, 7], hut: [8.4, 6.6] };
  function chaseCover(B, D, list, color, kind) {
    const SILL = 0xd6a93b, rects = [];
    D.vaults = D.vaults || []; D.pallets = D.pallets || [];
    for (const [type, cx, cz, turns = 0, existingCover = false] of list) {
      const flat = turns % 2, at = (x, z) => [[cx + x, cz + z], [cx - z, cz + x], [cx - x, cz - z], [cx + z, cz - x]][turns];
      const put = (x, y, z, w, h, d, c, f) => { const [a, b] = at(x, z); B.push([rd(a), y, rd(b), flat ? d : w, h, flat ? w : d, c, f || 0, f === 1 ? 'none' : kind]); };
      const mark = (list, x, z) => { const [a, b] = at(x, z); list.push([rd(a), rd(b), flat]); };
      const windowWall = (z, half) => {
        const w = half - .8;
        for (const s of [-1, 1]) put(s * (.8 + w / 2), 0, z, w, 2.6, .5, color);
        put(0, 0, z, 1.6, .9, .5, color); put(0, .9, z, 1.6, .07, .62, SILL);
        put(0, 2.25, z, 1.6, .35, .5, color); put(0, .97, z, 1.6, 1.28, .5, 0, 2);   // open to see through, closed to walk through
        mark(D.vaults, 0, z);
      };
      const palletWall = (z, half) => {
        const w = half - 1.1;
        for (const s of [-1, 1]) { put(s * (1.1 + w / 2), 0, z, w, 2.6, .6, color); put(s * 1.2, 2.6, z, .3, .12, .7, SILL, 1); }
        mark(D.pallets, 0, z);
      };
      // Returns hide the runner's next turn. A staggered screen lets them
      // double back or peel off before the killer reaches the same corner.
      const wing = (x, z, length) => {
        put(x, 0, z, .5, 2.62, length, color);
        put(x, 2.62, z, .58, .1, length + .04, 0x29262b, 1);
      };
      const screen = (x,z,w) => {
        put(x,0,z,w,2.36,.48,color);
        // Distinguish the cross walls from vault lips without a HUD marker.
        if(kind==='stone'){
          put(x,2.36,z,w+.12,.16,.64,0x928899,1);
          for(const s of [-1,1]) put(x+s*(w/2-.21),0,z,.42,2.62,.68,0x514956,1);
        }else if(kind==='metal'){
          put(x,2.18,z,w,.13,.51,0xb95230,1);
          for(const s of [-1,1]) put(x+s*(w/2-.09),0,z,.18,2.49,.57,0x293139,1);
        }else{
          for(const s of [-1,1]) put(x+s*(w/2-.13),0,z,.26,2.48,.56,0x322e30,1);
          for(const y of [.36,1.95]) put(x,y,z,w-.28,.14,.54,0x49332a,1);
        }
      };
      if (type === 'window') {
        windowWall(0,4.1);
        wing(3.85,1.96,3.44);
        wing(-3.85,-1.58,2.68);
        screen(-1.85,3.48,4.3);
      } else if (type === 'pallet') {
        palletWall(0,4.1);
        wing(-3.85,1.88,3.16);
        wing(3.85,-1.88,3.16);
        // At Last Cut Mill the existing log stack already conceals this turn.
        if (!existingCover) screen(turns%2 ? .7 : 1.15,3.26,3.65);
      } else if (type === 'pen') {
        windowWall(-3,4.1); palletWall(3,4.1);
        wing(3.85,-1.1,3.3);
        wing(-3.85,1.1,3.2);
        // A blind centre lane, with room for a running approach on either side.
        screen(turns%2 ? -.68 : .68,0,3.55);
      } else {
        windowWall(-3,4); palletWall(3,4);
        wing(3.8,0,5.4);
        wing(-3.8,1.46,2.48);
        wing(-3.8,-2.38,.64);
        screen(1.05,0,2.9);
        put(0,2.72,0,8.9,.22,7.1,color,0);
      }
      const [w, d] = LOOP_SIZE[type], a = (flat ? d : w) / 2, b = (flat ? w : d) / 2;
      rects.push([cx - a, cx + a, cz - b, cz + b]);
    }
    return rects;
  }

  // ---------- Slasher: yards ----------
  // Closes up the open ground between the landmarks. Everything here stands free with at least 1.8 m round it, so
  // it breaks sightlines and adds loops without ever making a dead end. Positions come from tools/slash-yards.js.
  // Entries are [piece, x, z, quarterTurns]; night.js dresses each piece from D.yards in the map's own material.
  //   part: [x, z, width, depth, height]
  const YARD = {
    wall: [[0, 0, 7, 'T', 2.5]],
    ell: [[0, -1.6, 6, 'T', 2.5], ['-', .55, 'T', 4.3, 2.5]],
    tee: [[0, -1.5, 6.4, 'T', 2.5], [.4, .6, 'T', 4.2, 2.5]],
    zed: [[-1.7, -1.5, 4, 'T', 2.5], [0, 0, 'T', 3, 2.5], [1.7, 1.5, 4, 'T', 2.5]],
    block: [[0, 0, 3, 2.6, 2.3]],
    stack: [[0, 0, 6.2, 2.2, 2.4]],
    low: [[0, 0, 4.6, .9, 1.1]],
  };
  const YARD_LOOK = { // wall thickness, colour and sound of walls, then of blocks and stacks
    camp: [1, 0x2b4530, 'grass', 0x6d4c33, 'wood'], farm: [1.2, 0xb58a3c, 'grass', 0x7d3a2c, 'wood'],
    shift: [.9, 0x46525c, 'metal', 0x8a4a2c, 'metal'], abbey: [.7, 0x6d6873, 'stone', 0x7a7580, 'stone'],
    timber: [1.3, 0x8a6039, 'wood', 0x6b4528, 'wood'],
  };
  function yardParts(piece, T) {
    return YARD[piece].map(([x, z, w, d, h]) => { w = w === 'T' ? T : w; d = d === 'T' ? T : d; return [x === '-' ? T / 2 - 3 : x, z, w, d, h]; });
  }
  const spin = (cx, cz, turns) => (x, z) => [[cx + x, cz + z], [cx - z, cz + x], [cx - x, cz - z], [cx + z, cz - x]][turns];
  function yards(B, D, map, list) {
    const [T, wall, wk, solid, sk] = YARD_LOOK[map], rects = [];
    D.yards = [];
    for (const [piece, cx, cz, turns = 0] of list) {
      if (piece === 'hall') { rects.push(hall(B, D, map, cx, cz, turns)); continue; }
      const at = spin(cx, cz, turns), flat = turns % 2, bulk = piece === 'block' || piece === 'low' || piece === 'stack' && map !== 'farm';
      for (const [x, z, w, d, h] of yardParts(piece, T)) {
        const [a, b] = at(x, z), W = flat ? d : w, L = flat ? w : d;
        B.push([rd(a), 0, rd(b), W, h, L, bulk ? solid : wall, 0, bulk ? sk : wk]);
        D.yards.push([piece, rd(a), rd(b), W, h, L]);
        rects.push([a - W / 2, a + W / 2, b - L / 2, b + L / 2]);
      }
    }
    return rects;
  }
  // A roofed hall to run through: doors at opposite corners, a window to vault in each end, and two offset
  // partitions inside so nobody can see from one door to the other. 13 x 11 m.
  function hall(B, D, map, cx, cz, turns) {
    const [, , , col, kind] = YARD_LOOK[map], at = spin(cx, cz, turns), flat = turns % 2, H = 3, W = 6.5, L = 5.5, T = .5, IN = 0x5d4a3c, SILL = 0xd6a93b;
    const put = (x, y, z, w, h, d, c, f, k) => { const [a, b] = at(x, z); B.push([rd(a), rd(y), rd(b), rd(flat ? d : w), rd(h), rd(flat ? w : d), c, f || 0, k || kind]); };
    for (const s of [-1, 1]) {
      // long wall with a 2 m doorway 3.9 m off centre
      put(s * -5.825, 0, s * -L, 1.85, H, T, col); put(s * 1.925, 0, s * -L, 9.65, H, T, col); put(s * -3.9, 2.3, s * -L, 2, H - 2.3, T, col);
      // end wall with a window to vault in the middle
      for (const e of [-1, 1]) put(s * W, 0, e * 3.275, T, H, 4.95, col);
      put(s * W, 0, 0, T, .9, 1.6, col); put(s * W, .9, 0, .62, .07, 1.6, SILL); put(s * W, 2.25, 0, T, H - 2.25, 1.6, col); put(s * W, .97, 0, T, 1.28, 1.6, 0, 2);
      const [vx, vz] = at(s * W, 0); D.vaults.push([rd(vx), rd(vz), flat ? 0 : 1]);
      put(s * -.5, 0, s * -1.9, 7, 2.6, .3, IN); put(s * -3.2, 0, s * -.7, .3, 2.6, 2.1, IN);
    }
    put(0, -.18, 0, W * 2 - T, .2, L * 2 - T, 0x4b3a2c, 1, 'wood');
    put(0, H, 0, W * 2 + .9, .24, L * 2 + .9, 0x35302f, 1, kind);
    (D.halls = D.halls || []).push([cx, cz, turns]);
    (D.lamps = D.lamps || []).push([rd(cx), rd(cz), 2.35, 3]);
    return [cx - (flat ? L : W), cx + (flat ? L : W), cz - (flat ? W : L), cz + (flat ? W : L)];
  }
  LM.YARD = { YARD, parts: yardParts, LOOK: YARD_LOOK };
  const YARDS = {
    camp: [
      ['hall',35,46.5,0], ['hall',-36,-53.5,0], ['hall',50.5,34.5,1], ['hall',-14.5,-53,1], ['tee',-1,18.5,2], ['zed',39.5,-52.5,1],
      ['ell',-6.5,0.5,2], ['zed',54,-37,3], ['ell',-50.5,34,2], ['stack',1.5,-33,0], ['ell',-55,-40.5,1], ['tee',-4.5,43.5,0], ['zed',2,-51.5,0],
      ['stack',45,-28,1], ['ell',-41.5,-21.5,0], ['zed',-43,50.5,3], ['wall',-10.5,16.5,3], ['tee',-44,-43,2], ['ell',-0.5,-12,0], ['ell',9,52,3],
      ['zed',50.5,-49.5,2], ['ell',-41.5,26,3], ['stack',53.5,-9.5,3], ['wall',20,-49,2], ['block',51.5,54,0], ['tee',1.5,40.5,0],
      ['ell',-52.5,-3.5,0], ['ell',9,9,1], ['zed',5.5,17.5,0], ['tee',-55.5,17,1], ['stack',31,-50.5,2], ['ell',48,11,1], ['stack',-29.5,-4.5,2],
      ['wall',-56.5,34.5,1], ['zed',0.5,-41.5,1], ['tee',-2,-24,0], ['tee',-54,-31,1], ['block',2,-7.5,1], ['ell',-5.5,57.5,0], ['ell',-36,52,2],
      ['stack',30,2.5,1], ['zed',33.5,28.5,2], ['wall',23,-17.5,0], ['tee',-56,55.5,0], ['ell',-19.5,-26,3], ['wall',-16,22.5,0], ['ell',23,53,2],
      ['stack',58,-44.5,0], ['wall',-21.5,5.5,0], ['zed',11.5,-54,3], ['block',-48.5,54.5,3], ['block',-9.5,8,2], ['ell',53.5,-1.5,3],
      ['zed',-56,6.5,3], ['ell',-2,29.5,1], ['tee',17.5,-28,1], ['ell',-0.5,55,1], ['stack',-52.5,-50,3], ['zed',43,55.5,1], ['zed',-38.5,15,3],
      ['ell',50,-18.5,3], ['stack',-25,49.5,2], ['block',-47,42,0], ['wall',-57.5,26,2], ['ell',45.5,-58,3], ['block',16,-10.5,1], ['ell',-33.5,-22,0],
      ['block',3,0,0], ['block',-50,-19.5,0], ['stack',16.5,58.5,0], ['low',33.5,-17.5,1], ['low',51.5,-42.5,3], ['low',5.5,-14.5,3],
      ['block',-47,27.5,2],
    ],
    farm: [
      ['hall',-50,-41,1], ['hall',-3,-53,0], ['hall',55,46,1], ['hall',-48,55,0], ['zed',0,22.5,2], ['ell',-7,6,0], ['tee',7,51,1], ['zed',-34.5,-5,1],
      ['ell',1.5,29.5,3], ['stack',-45,3,0], ['ell',0.5,-1.5,2], ['zed',0,-36,1], ['tee',-2.5,56,0], ['ell',50,-56,0], ['ell',41.5,-1.5,2],
      ['tee',-11,20,1], ['zed',50,29.5,3], ['wall',-5.5,-12,1], ['stack',56.5,-44,2], ['ell',-52,-58,1], ['tee',-28,56,2], ['zed',37.5,50.5,0],
      ['block',46,16.5,3], ['block',-21.5,4,3], ['stack',-57.5,19,0], ['ell',34,-55.5,3], ['wall',-8.5,38,1], ['ell',28.5,14,3], ['ell',-17,-15,1],
      ['block',58.5,-8.5,1], ['stack',4.5,-27,3], ['block',16.5,49.5,1], ['block',7,18.5,2], ['ell',-25.5,-5,3], ['block',-21,-51,1],
      ['ell',6.5,59.5,1], ['stack',22,4.5,2],
    ],
    shift: [
      ['stack',-24,25.5,1], ['stack',12,34.5,1], ['stack',31,34,2], ['stack',-28,-37,2], ['stack',-5,-36.5,2], ['stack',-32,6,0],
      ['block',31.5,-2.5,0], ['stack',-21,-23.5,3], ['block',23,39.5,2], ['wall',24.5,-32,2], ['stack',-8,39.5,0], ['block',3.5,-37,2],
      ['low',-30,26,2], ['block',30.5,-25.5,2], ['ell',15.5,-31,2], ['low',-35.5,20,0], ['block',-12.5,-40,1], ['stack',-30,-14.5,1],
    ],
    abbey: [
      ['zed',1,33.5,0], ['ell',-5.5,-33,2], ['block',-27.5,-30.5,3], ['tee',18.5,-29.5,2], ['ell',23,25.5,2], ['zed',9.5,37,3], ['block',-36.5,-36,2],
      ['block',33.5,-25.5,3], ['zed',30,-42.5,2], ['ell',-24.5,38,0], ['wall',-25.5,-36.5,2], ['zed',-7.5,-41.5,2], ['ell',-32,28,0],
      ['tee',-29.5,-6,0], ['ell',-1.5,-27,0], ['tee',-5.5,40.5,3], ['ell',40,20.5,2], ['block',37.5,38,3], ['wall',-17.5,7.5,2], ['ell',9,20.5,0],
      ['tee',39.5,-7.5,2], ['zed',-12,-19.5,2], ['block',21.5,35,3], ['ell',-41,-19.5,2], ['block',-6.5,0,0], ['tee',-8,30,3], ['block',-32.5,42.5,1],
      ['ell',39.5,-35.5,0], ['ell',-32,-42.5,0], ['tee',23.5,-34.5,3], ['block',5.5,0,3], ['wall',27,44,0], ['wall',20.5,-7,0], ['zed',-29.5,-23,2],
      ['zed',-39,35,1], ['low',-12.5,-37,2], ['zed',-42,11.5,3], ['ell',-42.5,-27.5,3], ['ell',9.5,-31,2], ['low',-23,-43,2], ['block',30,24,1],
      ['block',29,7.5,1], ['low',16,0.5,2],
    ],
    timber: [
      ['hall',29,38.5,1], ['hall',-29,-38.5,1], ['hall',-38,-7,1], ['zed',29.5,-30.5,2], ['ell',-1.5,38.5,3], ['tee',-3.5,-40.5,1], ['zed',19.5,-38,1],
      ['stack',-40,28,0], ['ell',-15,39,2], ['tee',39,7,3], ['zed',41,-27.5,3], ['stack',-30,22.5,0], ['wall',9,36.5,3], ['ell',0,-34,2],
      ['tee',20.5,-27.5,2], ['zed',41.5,-38.5,0], ['tee',-40,40,1], ['stack',-19,-11.5,2], ['ell',-17,26,2], ['zed',31.5,-11,2], ['block',-2,-20,0],
      ['wall',1,19,2], ['zed',13,-45,2], ['stack',-23,42,1], ['ell',42,13,2], ['block',-9.5,-37,3], ['wall',-46,-24,3], ['wall',5.5,41.5,1],
      ['tee',36,-21,2], ['tee',32.5,4.5,1], ['ell',27,-44.5,0], ['block',7.5,12,2], ['stack',-9,41.5,3], ['zed',-40,20,0], ['stack',46,41,1],
      ['ell',6.5,-14.5,1], ['tee',37.5,26.5,1], ['tee',7.5,-42.5,3], ['wall',3,32.5,0], ['block',-8,-45,1], ['block',-45.5,-42.5,1], ['low',5,6,1],
      ['block',19.5,-11,2], ['ell',-34.5,45,2], ['ell',-44.5,34,0], ['low',-24,22.5,3], ['block',-7.5,-11,3], ['wall',-16.5,34,3], ['ell',-44.5,-19,2],
      ['stack',46,2.5,3], ['ell',-4.5,-26,2],
    ],
  };

  // ---------- Slasher: Hollow Pines Camp ----------
  // a two-storey lodge (bunk rooms upstairs, inside stair and an outside stair to a balcony), a watchtower,
  // cabins, a lake, hills. Opposing exit lanes.
  function camp() {
    const B = [], P = [], trees = [];
    const S = 64, F = 0x3b2a1e, D = {};
    B.push([0, -.2, 0, S * 2 + 6, .2, S * 2 + 6, 0x22331f, 0, 'grass']);
    B.push([0, -.18, 5 - S / 2, 3, .2, S + 10, 0x3d3226, 1, 'dirt'], [0, -.17, 0, 50, .2, 3, 0x3d3226, 1, 'dirt'], [22, -.18, 4.75, 3, .2, 8.5, 0x3d3226, 1, 'dirt']);
    fence(B, S, F, -S, 10);
    const cabs = [[-30, -30, 9, 7, 'sn', 0x7a5a3e], [30, -26, 9, 7, 'sn', 0x6f5640], [-26, 32, 9, 7, 'ns', 0x7a5a3e], [30, 36, 6, 5, 'ns', 0x5f5248], [-42, 2, 6, 8, 'ew', 0x6f5640], [42, -6, 6, 8, 'we', 0x7a5a3e], [-12, -38, 6, 5, 'ns', 0x5f5248], [10, 40, 6, 5, 'sn', 0x6f5640],
      // outer ring: ranger post, tackle shed, kennels, bunkhouse
      [57, 20, 8, 7, 'we', 0x7a5a3e], [-57, -20, 7, 8, 'ew', 0x5f5248], [22, -57, 8, 6, 'sn', 0x6f5640], [-24, 57, 9, 6, 'ns', 0x7a5a3e]];
    for (const [x, z, w, d, door, c] of cabs) cabin(B, x, z, w, d, door, c);
    // lodge: kitchen and dining below, bunk rooms above
    const st = stairs(B, 22, .02, 21.3, '-z', 1.3, .3, 11, 0x5e4632, 'wood'), h = st.hole();
    const LW = 0x6a4e36;
    const l1 = building(B, P, { x1: 14, z1: 10, cols: [5.5, 5, 5.5], rows: [6, 6], seed: 61, H: 3.05, mid: true, dm: 1.8, merge: { hall: 1 },
      types: [['kitchen', 'hall', 'dining'], ['dining', 'hall', 'storage']], out: [['s', 1], ['w', 0], ['e', 1]], outWall: LW, outKind: 'wood', wall: 0x8a6a4a, floor: 0x5e4632, glass: 0xffcf7a, ceil: 0x5a4332,
      holesAbove: [h], keep: [[st.x1 - .4, st.x2 + .4, st.z1 - 1, st.z2 + .2]] });
    const l2 = building(B, P, { x1: 14, z1: 10, cols: [5.5, 5, 5.5], rows: [6, 6], seed: 62, H: 3.05, y0: 3.3, dm: 1.8, merge: { hall: 1 },
      types: [['bedroom', 'hall', 'bedroom'], ['bedroom', 'hall', 'bath']], out: [['n', 1]], outWall: LW, outKind: 'wood', wall: 0x8a6a4a, floor: 0x5e4632, glass: 0xffcf7a, ceil: 0x5a4332, trim: 0x2e241c,
      holes: [h], keep: [[h[0] - .4, h[1] + .4, h[2] - 1.4, h[3] + .4]] });
    railHole(B, h, 3.3, '-z', 0x3a2d24);
    bx(B, 18.6, 25.4, 8.4, 9.8, 3.05, .25, 0x5e4632, 0, 'wood');
    bx(B, 18.6, 25.4, 8.34, 8.4, 3.3, 1, 0x3a2d24, 0, 'wood'); bx(B, 25.4, 25.46, 8.34, 9.8, 3.3, 1, 0x3a2d24, 0, 'wood');
    for (const x of [18.8, 25.2]) bx(B, x - .1, x + .1, 8.45, 8.65, 0, 3.05, 0x3a2d24, 0, 'wood');
    stairs(B, 14.42, 0, 9.1, '+x', 1.3, .3, 11, 0x5e4632, 'wood');
    // watchtower, lake and dock, hills
    const tw = watchtower(B, -40, 34, 0x5a4632);
    B.push([18, -.18, -42, 16, .2, 10, 0x1f3a52, 1, 'none'], [18, 0, -36.5, 1.6, .15, 6, 0x5e4632, 1, 'wood']);
    const hills = [mound(B, -20, 14, 7, 4, 0x26381f), mound(B, 40, -40, 8, 5, 0x26381f), mound(B, -44, -32, 6, 4, 0x26381f), mound(B, 8, 28, 6, 3, 0x26381f), mound(B, 57, -24, 6, 4, 0x26381f), mound(B, -57, 46, 6, 4, 0x26381f)];
    B.push([0, -.16, 4, 3.2, .2, 2.4, 0x555555, 1, 'concrete']);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B.push([rd(-9 + Math.cos(a) * .7), 0, rd(-5 + Math.sin(a) * .7), .3, .25, .3, 0x777777, 1, 'stone']); }
    P.push(['table', -32.8, -28, 0], ['crate', -33.5, -32.5, 0], ['bed', -27.2, -31.6, 1], ['chair', -32.8, -29, 2], ['radio', -32.8, -28, 0, .765],
      ['crate', 33, -28, 0], ['barrel', 27, -28.5, 0], ['table', 28, -27, 0], ['drawers', 33, -23.4, 2], ['teddy', 27.7, -26.9, 0, .765],
      ['bed', -22.8, 33.6, 1], ['bookshelf', -30, 34.8, 2], ['crate', -29, 30, 0], ['crate', 31.5, 37, 0], ['barrel', 28.4, 37, 0],
      ['bed', -43.5, -.5, 0], ['drawers', -43.8, 4.5, 1], ['table', 43.5, -8.6, 1], ['chair', 42.5, -7.4, 0], ['gascan', 43.6, -3, 0],
      ['bed', -13.85, -39, 1], ['crate', -10, -39.5, 0], ['drawers', 11.5, 41, 0], ['barrel', 8.4, 41.2, 0],
      ['log', -11, -5, 1], ['log', -9, -2.6, 0], ['stump', -7, -7, 0], ['stump', -11, -7.5, 0],
      ['rock', -20, 14, 0, 1.2], ['rock', 40, -40, 0, 1.5], ['stump', -44, -32, 0, 1.2], ['log', 8, 28, 1, .9], ['rock', 16, 14, 0], ['rock', -14, 5, 0], ['rock', 7, -30, 0], ['rock', -36, 18, 0], ['rock', 44, 44, 0], ['log', 18, -3, 0], ['log', -5, 36, 1],
      ['crate', 5, -47, 0], ['barrel', -6, -47, 0], ['pallet', 10, 15, 0], ['bucket', 19, -34, 0], ['wheelbarrow', -6, 15, 0], ['tire', 26, 0, 0],
      ['crate', -39, 33, 0, 6], ['radio', -41, 35, 0, 6], ['barrel', -33, 44, 0], ['log', -36, 46, 0], ['bench', 24.2, 9.42, 0, 3.3], ['plant', 25, 8.8, 0, 3.3],
      ['crate', 15, 8, 0], ['haybale', 31.4, 14, 1], ['bin', 31, 20, 0], ['wheelbarrow', 12, 20, 1]);
    const lodge = [13, 31, 7.6, 23];
    const cover = chaseCover(B, D, [['hut',11,-3,2], ['hut',-18,-3,0], ['hut',-9,-17,3], ['pen',12,-19,2], ['pen',27,-8,1], ['hut',-11,29,0], ['pen',-28,-16,1], ['hut',23,28,0], ['pen',-33,5,3],
      ['pen',12,-36,0], ['pen',40,17,2], ['window',-14,-33,0], ['window',-32,21,3], ['window',41,-17,2], ['window',28,-36,1], ['window',-44,-10,3], ['window',43,2,0],
      ['pallet',-14,46,3], ['pallet',18,46,1], ['pallet',-28,-41,3], ['pallet',-27,41,2], ['pallet',-47,13,3]], 0x5f4a36, 'wood');
    cover.push(...yards(B, D, 'camp', YARDS.camp));
    forest(trees, 250, 1337, [2 - S, S - 2, 2 - S, S - 2], [...cover, ...[[57, 20], [-57, -20], [22, -57], [-24, 57], [56, 56], [-56, -56], [56, -56], [-56, 20], [46, -48], [-46, 46], [46, 46], [-48, -48], [-46, 24], [0, 46], [-48, -14], [24, -34], [34, 4]].map(([x, z]) => [x, x, z, z]), ...cabs.map(([x, z, w, d]) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2]), lodge, tw, ...hills, [9, 27, -48, -36], [-3, 3, -S - 1, S + 1], [-12, 12, -10, 16], [-25, 25, -1.5, 1.5], [-12, -6, -8, -2]]);
    return {
      title: 'Hollow Pines Camp', yards: D.yards, halls: D.halls, vaults: D.vaults, pallets: D.pallets, boxes: B, props: P, trees, bounds: [-S + .4, S - .4, -S - 9.6, S + 9.6], roam: [-S, S, -S - 10, S + 10],
      ceilings: [...l1.ceilings, ...l2.ceilings], lights: [...l1.lights, ...l2.lights], climbs: B.climbs, levels: [0, 3.3, 6],
      views: [[22, 1.7, 26, 0, -.05], [22, 5, 14, 0, -.2], [-32, 7, 40, -.9, -.2], [0, 30, 52, 0, -.6]],
      theme: { phong: 1, bg: 0x070a10, sky: [0x020308, 0x0b1222, 0x05070b], moon: 1, fog: [0x070a10, 3, 26], hemi: [0x6e7fa8, 0x101418, .5], sun: [0x8ea2d6, .22, [-10, 20, -15]], night: 1, shadow: false, floor: 'grass' },
      gates: [-S,S].map(z=>[0,0,z,4.9,3,.3,0x6b4b2a]),
      gen: [0, 4], exitZ: -S - 3,
      fuseSpots: [[22,14,3.3],[-31.5, -31.6], [31, -27.6], [-27.5, 33.6], [31.9, 35], [-43.5, 3], [43.5, -5], [-10.2, -37.4], [8.3, 38.9], [-9.5, -7.2], [46, -48], [-46, 46], [46, 46], [-48, -48], [-46, 24], [0, 46], [-48, -14], [24, -34], [34, 4], [57, 21.9], [-57, -21.9], [24, -57], [-26, 57], [56, 56], [-56, -56]],
      campfire: [-9, -5],
      lamps: [[-30, -30], [30, -26], [-26, 32], [-42, 2], [42, -6], [22, 8.8, 2.6], [17, 22.6, 2.6], [-40, 34, 7.6], [-12, -38], [10, 40], ...(D.lamps || [])],
      spawns: [[-3, 8], [3, 8], [0, 10], [-4.5, 5], [4.5, 5], [0, 1], [-2, 12], [2, 12], [-6, 9], [6, 9], [-8, 11], [8, 11], [0, 14], [-4, 14], [4, 14], [0, 7]],
      killerSpawn: [[56, -56], [-46, 46], [56, 56], [-56, 20]],
    };
  }

  // ---------- Slasher: Blackwood Farm ----------
  // a tall barn with a hayloft (3.3) up a flight of stairs, a water tower lookout (6.0), the farmhouse, a silo,
  // corn fields and hills. Opposing exit lanes.
  function farm() {
    const B = [], P = [], trees = [];
    const S = 66, F = 0x4a3a2a, D = {};
    B.push([0, -.2, 0, S * 2 + 6, .2, S * 2 + 6, 0x2c3520, 0, 'dirt']);
    fence(B, S, F, -S, 10);
    B.push([0, -.18, 3 - S / 2, 3.2, .2, S + 6, 0x4a3d2e, 1, 'dirt'], [-14, -.17, -12, 26, .2, 3, 0x4a3d2e, 1, 'dirt'], [12, -.18, 14, 3, .2, 18, 0x4a3d2e, 1, 'dirt']);
    // barn: one tall room, a hayloft over the west end reached by stairs along the north wall
    const st = stairs(B, -25.82, .02, -25.5, '-x', 1.3, .3, 11, 0x5e4632, 'wood');
    const barn = building(B, P, { x1: -40, z1: -38, cols: [22], rows: [14], types: [['barn']], seed: 5, H: 6.6, out: [['e', 0, 3], ['w', 0], ['s', 0, 3]], outWall: 0x8a2c24, outKind: 'wood', wall: 0x7a3a2c, floor: 0x6e5640, floorKind: 'wood', glass: 0x1a1a1a, ceil: 0x4a3226, trim: 0x3a2420,
      keep: [[st.x1 - .4, st.x2 + 1.2, st.z1 - .6, st.z2 + .4], [-40, -29.5, -38, -24], [-30.4, -24.6, -38, -35.8]] });
    stairs(B, -25.82, .02, -36.9, '-x', 1.3, .3, 11, 0x5e4632, 'wood'); // a second way off the loft, at the far end
    bx(B, -40, -30, -38, -24, 3.05, .25, 0x6e5640, 0, 'wood');
    bx(B, -30, -29.92, -36.15, -26.25, 3.3, 1, 0x4a3226, 0, 'wood');
    for (const z of [-37.6, -31]) bx(B, -30.2, -29.95, z - .12, z + .12, 0, 3.05, 0x4a3226, 0, 'wood');
    bx(B, -39, -19, -37, -25, 7.2, .4, 0x5a1f1a, 1, 'wood'); bx(B, -38, -20, -35, -27, 7.6, .4, 0x5a1f1a, 1, 'wood'); bx(B, -37, -21, -33, -29, 8, .4, 0x5a1f1a, 1, 'wood');
    // farmhouse
    const fh = building(B, P, { x1: 16, z1: 20, cols: [8, 8], rows: [6, 6], types: [['kitchen', 'living'], ['bedroom', 'bath']], seed: 9, H: 2.8, out: [['w', 0], ['n', 1], ['s', 0]], outWall: 0xd8cfc0, outKind: 'wood', wall: 0xe8dcc6, glass: 0xffcf7a });
    bx(B, 14.4, 16, 21, 25, 0, .3, 0x6b4a33, 0, 'wood');
    // silo, water tower lookout, hills, corn fields made of rows with gaps
    B.push([-38, 0, 14, 6, 12, 6, 0x9aa0a6, 0, 'metal'], [-38, 12, 14, 6.4, .6, 6.4, 0x6f757b, 1, 'metal']);
    const tw = watchtower(B, 40, 36, 0x5a4a3a);
    bx(B, 38.6, 41.4, 34.6, 37.4, 8.95, 1.6, 0x6f757b, 1, 'metal');
    const hills = [mound(B, -46, -6, 7, 4, 0x2f3a22, 'dirt'), mound(B, 44, 8, 6, 3, 0x2f3a22, 'dirt'), mound(B, 0, 40, 6, 4, 0x2f3a22, 'dirt'), mound(B, 26, 46, 5, 3, 0x2f3a22, 'dirt')];
    const r = rng(77);
    const corn = (x1, x2, z1, z2) => {
      for (let z = z1; z <= z2; z += 3) {
        let x = x1;
        while (x < x2) { const len = 4 + r() * 7, e = Math.min(x2, x + len); B.push([rd((x + e) / 2), 0, rd(z), rd(e - x), 2.3, .45, 0x8e8a3c, 0, 'grass']); x = e + 1.6 + r() * 1.2; }
      }
    };
    corn(10, 48, -48, -8); corn(-48, -12, 26, 48);
    // outer ring: two tool sheds, a wind-break of late corn and two more hills
    corn(14, 46, 55, 61); corn(-46, -14, -61, -55);
    const sheds = [[59, 24, 8, 7, 'we'], [-59, -18, 8, 7, 'ew'], [58, -30, 7, 8, 'we'], [-58, 34, 7, 8, 'ew']];
    for (const [x, z, w, d, door] of sheds) cabin(B, x, z, w, d, door, 0x7d3a2c);
    hills.push(mound(B, 58, 0, 6, 4, 0x2f3a22, 'dirt'), mound(B, -58, 8, 6, 4, 0x2f3a22, 'dirt'));
    B.push([4, 0, 5.4, 6, 1, .2, 0x6b4b2a, 0, 'wood'], [-10, 0, -4, .2, 1, 8, 0x6b4b2a, 0, 'wood'], [0, -.16, 6, 3.2, .2, 2.4, 0x555555, 1, 'concrete']);
    // paddock fence
    bx(B, -30, -10, 0, .2, 0, 1, 0x6b4b2a, 0, 'wood'); bx(B, -30, -29.8, -10, 0, 0, 1, 0x6b4b2a, 0, 'wood'); bx(B, -30, -18, -10.2, -10, 0, 1, 0x6b4b2a, 0, 'wood');
    P.push(['haybale', -10, -18, 0], ['haybale', -10, -18, 0, .6], ['haybale', -8.6, -18, 0], ['tractor', 7, -2, 1], ['wheelbarrow', -4, 14, 0], ['pumpkin', 2, 16, 0], ['pumpkin', 3, 16.5, 0], ['pumpkin', 2.6, 17.4, 0],
      ['barrel', -33, 11, 0], ['barrel', -32.3, 11.4, 0], ['crate', 12, 4, 0], ['crate', 12.9, 4, 0], ['bucket', -14, 4, 0], ['gascan', 8, -3.6, 0], ['log', 24, -4, 1], ['stump', 27, -6, 0], ['rock', -20, -46, 0], ['rock', 50, 16, 0],
      ['tire', 36, -2, 0], ['tire', 36, -1, 0], ['car', 32, 12, 1], ['spool', -20, 18, 0], ['pallet', -24, -6, 0], ['crate', -24, -6, 0, .14], ['haybale', -20, -4, 1], ['bucket', -16, -2, 0],
      ['haybale', -38.4, -36.4, 0, 3.3], ['haybale', -38.4, -35.2, 0, 3.3], ['haybale', -38.4, -36.4, 0, 3.9], ['haybale', -36.4, -30, 1, 3.3], ['haybale', -34, -36.8, 0, 3.3], ['crate', -38.6, -26, 0, 3.3], ['pumpkin', -32, -28, 0, 3.3], ['bucket', -31, -34, 0, 3.3], ['lamp', -39.2, -25, 0, 3.3],
      ['rock', -46, -6, 0, 1.2], ['stump', 44, 8, 0, .9], ['rock', 0, 40, 0, 1.2], ['log', 26, 46, 0, .9], ['crate', 39, 35, 0, 6], ['radio', 41, 37, 0, 6], ['barrel', 46, 44, 0], ['bench', 14.8, 27, 1]);
    const cover = chaseCover(B, D, [['pen',17,-3,2], ['pen',-16,11,0], ['hut',14,13,1], ['hut',-9,-25,3], ['hut',-30,-17,0], ['pen',13,39,3], ['pen',-11,-41,3], ['pen',39,25,1], ['hut',-48,-20,2],
      ['pen',14,-54,0], ['hut',-14,53,2], ['window',-12,-6,3], ['window',5,-17,3], ['window',33,4,1], ['window',-33,7,2], ['window',-29,22,2], ['window',-46,18,1],
      ['pallet',30,38,0], ['pallet',-29,-43,0], ['pallet',51,-13,3], ['pallet',53,13,3], ['pallet',-59,-5,2]], 0x7a4a34, 'wood');
    cover.push(...yards(B, D, 'farm', YARDS.farm));
    forest(trees, 110, 4242, [2 - S, S - 2, 2 - S, S - 2], [...cover, ...sheds.map(([x, z, w, d]) => [x - w / 2, x + w / 2, z - d / 2, z + d / 2]), ...[[50, 50], [-50, -50], [50, -50], [-50, 4], [60, 60], [-60, -60], [60, -60], [-60, 60], [-50, 20], [50, -4], [-6, 30], [46, 24], [-20, -14], [-50, -30], [30, -50], [0, 50], [6, -40], [-30, -46]].map(([x, z]) => [x, x, z, z]), [-41, -17, -39, -23], [15, 33, 19, 33], [-42, -34, 10, 18], [9, 49, -49, -7], [-49, -11, 25, 49], [13, 47, 54, 62], [-47, -13, -62, -54], [-3, 3, -S - 1, S + 1], [-14, 14, -8, 20], [30, 36, 9, 15], [-31, -9, -11, 1], tw, ...hills]);
    return {
      title: 'Blackwood Farm', yards: D.yards, halls: D.halls, vaults: D.vaults, pallets: D.pallets, boxes: B, props: P, trees, bounds: [-S + .4, S - .4, -S - 9.6, S + 9.6], roam: [-S, S, -S - 10, S + 10],
      ceilings: [...barn.ceilings, ...fh.ceilings], lights: [...barn.lights, ...fh.lights], climbs: B.climbs, levels: [0, 3.3, 6],
      views: [[-22, 1.7, -30, 1.4, -.05], [-33, 5, -31, -1.5, -.3], [36, 7.6, 41, .7, -.2], [0, 30, 54, 0, -.6]],
      theme: { phong: 1, bg: 0x0a0c08, sky: [0x020304, 0x121a14, 0x050605], moon: 1, fog: [0x0a0c08, 3, 25], hemi: [0x7a8a7a, 0x12140e, .5], sun: [0x9fb0c9, .2, [12, 20, -10]], night: 1, shadow: false, floor: 'dirt', leaf: 0x1d2d1a, leaf2: 0x24381f },
      gates: [-S,S].map(z=>[0,0,z,4.9,3,.3,0x6b4b2a]),
      gen: [0, 6], exitZ: -S - 3,
      fuseSpots: [[-34,-32,3.3],[-21, -35], [-24, -28], [20, 22.5], [28, 30], [-38, 20], [6, -40], [-30, -46], [-50, 20], [50, -50], [50, -4], [-6, 30], [46, 24], [-20, -14], [14, 4], [-50, -30], [30, -50], [0, 50], [8, 22], [-26, 12], [59, 25.9], [-59, -19.9], [58, -32], [-58, 36]],
      lamps: [[-17.5, -31, 3.6], [-35, -31, 6], [15.5, 23, 2.5], [0, 6, 2.4], [-38, 18, 3], [40, 36, 7.6], ...(D.lamps || [])],
      spawns: [[-3, 10], [3, 10], [0, 12], [-4.5, 8], [4.5, 8], [0, 3], [-2, 14], [2, 14], [-6, 11], [6, 11], [-8, 13], [8, 13], [0, 16], [-4, 16], [4, 16], [0, 9]],
      killerSpawn: [[60, 60], [-60, -60], [60, -60], [-60, 60]],
    };
  }

  // ---------- Deathrun courses ----------
  // a course runs along +z; runners on x -3..3, the death player on a walkway at x 6..10 with buttons
  function course(name, title, seed, plan, theme) {
    const B = [], traps = [], DY = 2.5, CX = 7.3; // Death's corridor: floor height DY, centre line x = CX (walls at 5 and 9.6)
    const PW = 3, top = 0, ground = (x1, x2, z1, z2, c, k) => B.push([rd((x1 + x2) / 2), top - 1, rd((z1 + z2) / 2), rd(x2 - x1), 1, rd(z2 - z1), c, 0, k]);
    const C = theme.path, K = theme.pathKind;
    let z = -10;
    ground(-PW - 1, PW + 1, z, 0, C, K); // start pad
    z = 0;
    const r = rng(seed);
    for (const s of plan) {
      const [kind, len] = s;
      if (kind === 'floor') ground(-PW, PW, z, z + len, C, K);
      else if (kind === 'gap') { /* nothing: jump */ }
      else if (kind === 'split') {
        for (const side of [-1, 1]) ground(side * 1.8 - .9, side * 1.8 + .9, z, z + len, theme.beam, K);
      } else if (kind === 'weave') {
        // Overlapping lanes at each seam allow a continuous run without jumping.
        for (let i = 0; i < 4; i++) {
          const x = i % 2 ? 1.1 : -1.1;
          ground(x - 1.7, x + 1.7, z + i * len / 4, z + (i + 1) * len / 4, i % 2 ? C : theme.beam, K);
        }
      } else if (kind === 'stones') {
        let k = 0;
        for (let q = z; q < z + len - .5; q += 2.2) { const x = (k++ % 2 ? 1 : -1) * (1 + r() * .8); ground(x - .75, x + .75, q, q + 1.4, C, K); }
      } else if (kind === 'islands') {
        // wide staggered platforms with a 1.2 m jump between them; use a length of 3.8n - 1.2
        let k = 0;
        for (let q = z; q < z + len - .5; q += 3.8) { const x = k++ % 2 ? 1.2 : -1.2; ground(x - 1.6, x + 1.6, q, q + 2.6, k % 2 ? theme.beam : C, K); }
      } else if (kind === 'beam') ground(-.6, .6, z, z + len, theme.beam || C, K);
      else if (kind === 'steps') { for (let i = 0; i < len / 2; i++) B.push([0, top - 1, rd(z + i * 2 + 1), PW * 2, 1 + (i % 2 ? .4 : 0) + Math.min(i, len / 2 - 1 - i) * .4, 2, C, 0, K]); }
      else {
        ground(-PW, PW, z, z + len, C, K);
        const zone = [-PW, PW, rd(z + .5), rd(z + len - .5)];
        traps.push({ kind, zone, btn: [5.75, rd(z + len / 2), DY] });
        if (kind === 'drop') B.pop(), ground(-PW, PW, z, z + .5, C, K), ground(-PW, PW, z + len - .5, z + len, C, K);
      }
      z += len;
    }
    const end = z;
    ground(-PW - 1, PW + 1, end, end + 10, theme.finish, 'tile');
    // Death's corridor: raised and walled off beside the course, with a window over every trap and its button under it
    {
      const z1 = -9, z2 = end + 4, cz = rd((z1 + z2) / 2), L = rd(z2 - z1), WT = DY + 2.9, wall = theme.booth || theme.wall;
      B.push([CX, DY - .3, cz, 4.9, .3, L, theme.walk, 0, theme.walkKind]);   // floor, x 4.85..9.75
      B.push([CX, WT, cz, 4.9, .25, L, wall, 0, theme.wallKind]);              // roof
      B.push([9.6, DY, cz, .3, 2.9, L, wall, 0, theme.wallKind]);              // outer wall
      for (const zz of [z1 + .15, z2 - .15]) B.push([7.3, DY, rd(zz), 4.3, 2.9, .3, wall, 0, theme.wallKind]); // ends
      // inner wall (x 4.85..5.15) with a low, wide window over each trap: sill 0.3 m, lintel from 2.2 m
      const wins = traps.map(t => t.btn[1]).sort((a, b) => a - b), HW = 1.3;
      let zc = z1;
      for (const wz of wins) {
        const a = wz - HW, b = wz + HW;
        if (a > zc + .01) B.push([5, DY, rd((zc + a) / 2), .3, 2.9, rd(a - zc), wall, 0, theme.wallKind]);
        B.push([5, DY, rd(wz), .3, .3, HW * 2, theme.rail, 0, 'metal']);
        B.push([5, DY + 2.2, rd(wz), .3, .7, HW * 2, wall, 0, theme.wallKind]);
        zc = b;
      }
      if (z2 > zc + .01) B.push([5, DY, rd((zc + z2) / 2), .3, 2.9, rd(z2 - zc), wall, 0, theme.wallKind]);
      B.push([5.32, DY, cz, .06, 2.9, L, 0, 2]); // invisible: nobody climbs out of a window
      // supports under the corridor
      for (let q = z1 + 4; q < z2; q += 12) B.push([CX, -30, rd(q), 1.2, 30 + DY - .3, 1.2, theme.pillar, 1, theme.wallKind]);
    }
    // an invisible wall so nobody crosses from the course
    B.push([4.5, -20, rd((end - 10) / 2), .3, 40, rd(end + 20), 0, 2]);
    B.push([4.6, 0, rd((end - 14) / 2), .1, 1.1, rd(end + 14), theme.rail, 1, 'metal']);
    B.push([0, top - 1, -10.2, 9, 5, .4, theme.wall, 0, theme.wallKind], [-PW - 1.2, -1, rd((end) / 2), .4, 4, rd(end + 20), 0, 2]);
    // pillars and decoration along the sides
    for (let q = -6; q < end + 10; q += 9) {
      B.push([-PW - 4 - r() * 4, -30, rd(q), 1.5 + r(), 26 + r() * 3, 1.5 + r(), theme.pillar, 1, theme.wallKind]);
      B.push([12.5 + r() * 3, -30, rd(q + 4), 1.5 + r(), 26 + r() * 4, 1.5 + r(), theme.pillar, 1, theme.wallKind]);
    }
    // The chequered stripe straddles the same plane the host checks.
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++)
      B.push([i * .5 - 3.75, .006, rd(end + .8 + j * .4), .5, .014, .4, (i+j)%2 ? 0xffffff : 0x1c2027, 1, 'none']);
    B.push([0, 2.5, end + 9.8, 8, 1.2, .3, 0x2fa84f, 1, 'none']);
    // the end room around the finish, with an arch over the way in
    B.push([-4.25, 0, rd(end + 5), .3, 3.6, 10, theme.wall, 0, theme.wallKind], [4.25, 0, rd(end + 5), .3, 3.6, 10, theme.wall, 0, theme.wallKind]);
    B.push([0, 0, rd(end + 10.12), 8.8, 3.6, .24, theme.wall, 0, theme.wallKind], [0, 3.6, rd(end + .2), 8.8, .5, .4, theme.rail, 1, 'metal']);
    // The duel arena: a closed yard far off to the side. Both halves mirror each other. A screen hides each spawn,
    // the tall core and side containers split three lanes, and low blocks give crouching cover.
    const ax = -30, az = rd(end / 2);
    const at = (x, z) => [rd(ax + x), rd(az + z)];
    const arena = { c: [ax, az], y: 0, spawns: [at(0, -12.4), at(0, 12.4)],
      // walking points and the links between them, for bots
      nodes: [[0, -12.4], [-3.7, -11], [3.7, -11], [-3.7, 0], [3.7, 0], [-3.7, 11], [3.7, 11], [0, 12.4]].map(([x, z]) => at(x, z)),
      links: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 7]] };
    {
      const put = (x, y, z, w, h, d, c, f, k) => B.push([rd(ax + x), y, rd(az + z), w, h, d, c, f, k]);
      const floor = theme.arena || theme.path, cover = theme.cover || theme.walk;
      put(0, -1, 0, 18, 1, 28, floor, 0, theme.pathKind);
      for (const s of [-1, 1]) {
        const team = s < 0 ? 0x3f8fd8 : 0xd8493f;
        put(0, 0, s * 14.2, 18.8, 4.5, .4, theme.wall, 0, theme.wallKind);
        put(s * 9.2, 0, 0, .4, 4.5, 28, theme.wall, 0, theme.wallKind);
        put(s * 8.94, 3.7, 0, .08, .25, 27, theme.rail, 1, 'none');
        put(0, 3.7, s * 13.94, 17, .25, .08, team, 1, 'none');
        put(0, 0, s * 9.6, 5, 2.6, .4, cover, 0, theme.wallKind);            // spawn screen
        put(0, 2.6, s * 9.6, 5.1, .12, .5, team, 1, 'metal');
        put(s * 6.4, 0, 0, 1.2, 2.6, 3.4, cover, 0, theme.wallKind);         // side container
        put(s * 6.4, 2.6, 0, 1.3, .12, 3.5, theme.rail, 1, 'metal');
        put(0, 0, s * 12.4, 2.4, .02, 1.6, team, 1, 'none');
        for (const x of [-5.6, 5.6]) {
          put(x, 0, s * 5, 2.2, 1.15, .7, theme.pillar, 0, theme.wallKind);  // low cover
          put(x, 1.15, s * 5, 2.3, .06, .8, team, 1, 'metal');
        }
      }
      put(0, 0, 0, 2.4, 2.6, 2.4, theme.pillar, 0, theme.wallKind);
      put(0, 2.6, 0, 2.6, .14, 2.6, theme.rail, 1, 'metal');
      put(0, 0, 0, 4.4, .02, 4.4, theme.rail, 1, 'none');
    }
    const spawns = [];
    for (let i = 0; i < 16; i++) spawns.push([rd(-3 + (i % 4) * 2), rd(-8 + Math.floor(i / 4) * 1.8)]);
    return {
      title, boxes: B, props: [], traps, bounds: [-40, 10.6, -10, end + 10], roam: [-PW - 1, 10, -10, end + 10], spawns,
      deathSpawn: [6.65, traps[0].btn[1], DY], finishZ: end + 1, courseEnd: end, plan, arena,
      lamps: [[CX + 1, -4, DY + 2.4], [CX + 1, rd(end * .35), DY + 2.4], [CX + 1, rd(end * .7), DY + 2.4], [arena.c[0], arena.c[1], 3.6]],
      pit: [-6, theme.pit, theme.glow], theme: theme.t,
    };
  }
  function relay() {
    const map = course('relay', 'Neon Relay', 41, [
      ['floor', 4], ['split', 9], ['floor', 3], ['push', 6], ['floor', 3], ['drop', 7],
      ['floor', 4], ['weave', 16], ['floor', 3], ['crush', 5], ['fire', 6], ['floor', 4],
      ['gap', 1.7], ['floor', 4], ['spike', 6], ['floor', 3], ['split', 12], ['floor', 3],
      ['drop', 6], ['floor', 3], ['push', 6], ['floor', 3], ['crush', 5], ['floor', 4],
    ], {
      path: 0x53658c, pathKind: 'tile', beam: 0x21dacc, finish: 0x24b998, walk: 0x424165, walkKind: 'metal',
      rail: 0xff50ae, wall: 0x272547, wallKind: 'metal', pillar: 0x39316a, pit: 0x170d35, glow: 1,
      t: { bg: 0x201337, sky: [0x100e2e, 0x81358a, 0x190f39], stars: 1, fog: [0x452069, 28, 115],
        hemi: [0xf2eeff, 0x8154bc, 1], sun: [0x9eefff, .7, [-8, 20, -10]], floor: 'tile' },
    });
    // Alternating illuminated gantries and a matching circuit grid below the track.
    const B = map.boxes;
    for (let z = 0; z < map.courseEnd; z += 12) {
      const c = z % 24 ? 0xff50ae : 0x36fff5;
      for (const x of [-4.6, 4.6]) {
        B.push([x, -6, z, .36, 12, .55, 0x242341, 1, 'metal'],
          [x, -6, z - .3, .16, 12, .06, c, 1, 'none']);
      }
      B.push([0, 6, z, 9.56, .35, .55, c, 1, 'none'],
        [0, -5.95, z, 32, .05, .15, c, 1, 'none']);
    }
    for (let x = -16; x <= 16; x += 4) B.push([x, -5.87, map.courseEnd / 2, .1, .04, map.courseEnd + 20, 0x8543be, 1, 'none']);
    return map;
  }

  function harbor() {
    const map = course('harbor', 'Breakwater', 27, [
      ['floor', 4], ['fire', 6], ['floor', 4], ['gap', 1.5], ['floor', 4], ['gap', 1.8],
      ['floor', 4], ['crush', 5], ['floor', 3], ['weave', 16], ['floor', 3], ['drop', 7],
      ['floor', 4], ['spike', 6], ['floor', 3], ['push', 6], ['floor', 3], ['split', 8],
      ['floor', 4], ['fire', 6], ['floor', 3], ['drop', 6], ['floor', 3], ['beam', 10],
      ['floor', 3], ['crush', 5], ['floor', 4],
    ], {
      path: 0xc5ac83, pathKind: 'wood', beam: 0xffb935, finish: 0x339d86, walk: 0x496377, walkKind: 'metal',
      rail: 0xf79532, wall: 0x34536b, wallKind: 'metal', pillar: 0x263f50, pit: 0x247f94, glow: 0,
      t: { bg: 0xffcd91, sky: [0x457fba, 0xffd69b, 0x388592], clouds: 1, cloudColor: 0xffebc5,
        fog: [0xffdfb9, 45, 165], hemi: [0xfff4da, 0x7797aa, .95], sun: [0xffca86, .8, [-20, 14, 8]], floor: 'wood' },
    });
    const B = map.boxes, steel = 0x29455c, yellow = 0xffaf27;
    // Dock cranes, suspended freight and operator cabins outside the running lanes.
    for (let z = 12; z < map.courseEnd; z += 36) {
      B.push([-14, -6, z, 2, 17, 2, yellow, 1, 'metal'],
        [-10, 11, z, 19, 1, 1.6, yellow, 1, 'metal'],
        [-18, 8, z, 3, 3, 2.4, steel, 1, 'metal'],
        [-12, 8, z, 2, 2.5, 2.4, 0xeef1db, 1, 'metal'],
        [-10.96, 8.8, z, .1, 1.4, 2, steel, 1, 'none']);
      for (const dz of [-.55, .55]) B.push([-6, 3, z + dz, .08, 8, .08, steel, 1, 'metal']);
      B.push([-6, 1, z, 2.4, 2, 5, z % 72 === 12 ? 0xc74a36 : 0x159389, 1, 'metal']);
      for (let i = -2; i <= 2; i++) B.push([-4.76, 1, z + i, .08, 2, .12, steel, 1, 'metal']);
    }
    return map;
  }

  function lava() {
    return course('lava', 'Molten Run', 3, [['floor', 2], ['drop', 6], ['floor', 4], ['gap', 1.8], ['floor', 4], ['spike', 6], ['floor', 3], ['stones', 12], ['floor', 2], ['fire', 6], ['floor', 3], ['push', 6], ['floor', 2], ['beam', 10], ['floor', 3], ['crush', 5], ['floor', 3], ['gap', 1.7], ['floor', 4], ['gap', 1.9], ['floor', 4], ['drop', 8], ['floor', 3], ['spike', 5], ['fire', 5], ['floor', 2], ['crush', 5], ['floor', 3]], {
      path: 0x5b5450, pathKind: 'stone', beam: 0x3a3532, finish: 0x2fa84f, walk: 0x4a4440, walkKind: 'metal', rail: 0xd9a22b, wall: 0x3a3532, wallKind: 'stone', pillar: 0x2a2320, pit: 0xff5a1f, glow: 1,
      t: { phong: 0, bg: 0x2a0d08, sky: [0x120404, 0x7a2a10, 0xff6a2a], fog: [0x6a200c, 25, 120], hemi: [0xffb08a, 0x8a2a10, .85], sun: [0xffcf99, .5, [8, 20, -14]], floor: 'stone' },
    });
  }
  function sky() {
    return course('sky', 'Sky Run', 8, [['floor', 3], ['spike', 6], ['floor', 2], ['stones', 10], ['floor', 2], ['push', 6], ['floor', 2], ['gap', 1.8], ['floor', 3], ['drop', 7], ['floor', 2], ['beam', 12], ['floor', 2], ['fire', 6], ['floor', 2], ['crush', 5], ['floor', 2], ['steps', 8], ['floor', 2], ['drop', 6], ['gap', 1.6], ['floor', 3], ['spike', 6], ['push', 6], ['floor', 3]], {
      path: 0xe8e2d4, pathKind: 'tile', beam: 0xd9a22b, finish: 0x2fa84f, walk: 0x8a8f96, walkKind: 'metal', rail: 0xd62c2c, wall: 0xbfc6cc, wallKind: 'concrete', pillar: 0xdfe6ee, pit: 0xffffff, glow: 0,
      t: { bg: 0x8cc8ff, sky: [0x2f7ae0, 0xbfe2ff, 0xffffff], clouds: 'low', fog: [0xcfe8ff, 40, 150], hemi: [0xffffff, 0x9ab0c8, .9], sun: [0xffffff, .7, [10, 25, -6]], floor: 'tile' },
    });
  }

  function glacier() {
    const map = course('glacier', 'Glacier Run', 52, [
      ['floor', 4], ['spike', 6], ['floor', 4], ['islands', 10.2], ['floor', 4], ['push', 6],
      ['floor', 3], ['beam', 9], ['floor', 4], ['drop', 7], ['floor', 4], ['gap', 1.7], ['floor', 4],
      ['crush', 5], ['floor', 4], ['stones', 10], ['floor', 3], ['fire', 6], ['floor', 3], ['weave', 14],
      ['floor', 3], ['spike', 6], ['floor', 4], ['drop', 6], ['floor', 3], ['split', 9], ['floor', 3], ['push', 6], ['floor', 4],
    ], {
      path: 0x9fc6d8, pathKind: 'tile', beam: 0x7cc4e4, finish: 0x2fa88f, walk: 0x6a8ca6, walkKind: 'metal',
      rail: 0xff8a3c, wall: 0x8fb4cc, wallKind: 'stone', pillar: 0xa9d6ec, pit: 0x2b7fae, glow: 0,
      t: { bg: 0xbfe3f5, sky: [0x4a86c4, 0xe4f4fb, 0x9fd0e8], clouds: 1, fog: [0xd8eef8, 32, 130],
        hemi: [0xffffff, 0x8fb8d4, .95], sun: [0xfff3dc, .7, [14, 18, -10]], floor: 'tile' },
    });
    // Icebergs in the water and broken ice arches over the track.
    const B = map.boxes, r = rng(520);
    for (let z = -4; z < map.courseEnd + 8; z += 11) for (const [x, n] of [[-13, 1], [17, 2]]) {
      const w = 4 + r() * 2, h = 4 + r() * 5;
      B.push([x, -6, rd(z + n * 3), rd(w), rd(h), rd(w), 0xe9f8ff, 1, 'stone'],
        [x + 1, rd(h - 6), rd(z + n * 3), rd(w * .55), 2.6, rd(w * .5), 0xb9e2f4, 1, 'stone']);
    }
    for (let z = 20; z < map.courseEnd; z += 32) {
      for (const x of [-4.7, 4.2]) B.push([x, -6, z, .8, 12, 1.4, 0xa6d8ee, 1, 'stone']);
      B.push([-.25, 6, z, 9.7, .9, 1.6, 0xe9f8ff, 1, 'stone']);
      for (let i = -3; i <= 3; i++) B.push([i * 1.15, rd(5.1 - (i & 1) * .3), z, .18, rd(.9 + (i & 1) * .3), .18, 0xd2f1ff, 1, 'none']);
    }
    return map;
  }

  function temple() {
    const map = course('temple', 'Sunken Temple', 63, [
      ['floor', 5], ['drop', 7], ['floor', 4], ['split', 10], ['floor', 4], ['crush', 5], ['floor', 4],
      ['gap', 1.6], ['floor', 4], ['fire', 6], ['floor', 4], ['stones', 12], ['floor', 4], ['spike', 6],
      ['floor', 4], ['islands', 14], ['floor', 3], ['push', 6], ['floor', 4], ['steps', 8], ['floor', 3],
      ['crush', 5], ['floor', 4], ['weave', 16], ['floor', 3], ['drop', 6], ['floor', 4], ['fire', 6], ['floor', 4],
    ], {
      path: 0xa39a73, pathKind: 'stone', beam: 0xc9b26a, finish: 0x3f9e58, walk: 0x6e6a4e, walkKind: 'stone',
      rail: 0xe0b83c, wall: 0x6d7350, wallKind: 'stone', pillar: 0x7e8160, pit: 0x1f5d47, glow: 0,
      t: { bg: 0xa9c98b, sky: [0x4c8f7a, 0xe6e3a4, 0x5f8f55], clouds: 1, fog: [0xbfd3a0, 26, 110],
        hemi: [0xf6ffd9, 0x4e6b3e, .9], sun: [0xffe9a8, .75, [-12, 22, 8]], floor: 'stone' },
    });
    // Stepped pyramids in the jungle water, with carved gateways over the course.
    const B = map.boxes;
    for (let z = 8, i = 0; z < map.courseEnd + 6; z += 26, i++) {
      const x = i % 2 ? 20 : -14;
      for (let k = 0; k < 5; k++) B.push([x, -6 + k * 2, z, 10 - k * 1.8, 2, 10 - k * 1.8, k % 2 ? 0x8c8f63 : 0x767c55, 1, 'stone']);
      B.push([x, 4, z, 1.6, 2.2, 1.6, 0xe0b83c, 1, 'metal']);
    }
    for (let z = 14; z < map.courseEnd; z += 30) {
      for (const x of [-4.7, 4.15]) B.push([x, -6, z, .7, 12, 1.6, 0x7e8160, 1, 'stone']);
      B.push([-.28, 6, z, 10.4, 1, 1.9, 0x969968, 1, 'stone'], [-.28, 7, z, 3, 1.4, 1.6, 0xc9b26a, 1, 'stone']);
      for (const x of [-.75, .2]) B.push([x, 7.5, z - .84, .4, .4, .1, 0x2ce0a0, 1, 'none']);
      for (const x of [-3.4, -1.9, 1.5, 3]) B.push([x, 4.4, z, .1, 1.6, .1, 0x3f8a3c, 1, 'none']);
    }
    return map;
  }

  function canyon() {
    const map = course('canyon', 'Canyon Express', 74, [
      ['floor', 4], ['push', 6], ['floor', 4], ['gap', 1.8], ['floor', 4], ['gap', 1.8], ['floor', 4],
      ['spike', 6], ['floor', 4], ['beam', 12], ['floor', 4], ['fire', 6], ['floor', 4], ['islands', 10.2],
      ['floor', 4], ['drop', 7], ['floor', 4], ['weave', 16], ['floor', 4], ['crush', 5], ['floor', 4],
      ['split', 11], ['floor', 4], ['spike', 6], ['floor', 4], ['gap', 1.6], ['floor', 4], ['push', 6], ['floor', 4], ['drop', 6], ['floor', 4],
    ], {
      path: 0xb5763f, pathKind: 'wood', beam: 0x8a5228, finish: 0x3b9a66, walk: 0x7c4a2c, walkKind: 'wood',
      rail: 0xf2c14e, wall: 0xa3532f, wallKind: 'wood', pillar: 0xc4683a, pit: 0xd99a5b, glow: 0,
      t: { bg: 0xf3b57a, sky: [0x3f86b8, 0xffd9a0, 0xd9874b], clouds: 1, fog: [0xf2c08c, 40, 150],
        hemi: [0xfff0d2, 0xb06a3c, .95], sun: [0xffdfa6, .85, [16, 20, 10]], floor: 'wood' },
    });
    // A trestle railway carries the track past layered mesas.
    const B = map.boxes, r = rng(740);
    for (const x of [-2.2, 2.2]) B.push([x, -1.5, rd(map.courseEnd / 2), .3, .4, map.courseEnd + 16, 0x6b3d20, 1, 'wood']);
    for (let z = -6; z < map.courseEnd + 8; z += 8) {
      for (const x of [-2.6, 2.6]) B.push([x, -6, z, .45, 4.5, .45, 0x6b3d20, 1, 'wood']);
      B.push([0, -3.4, z, 5.6, .3, .3, 0x7c4a2c, 1, 'wood']);
    }
    for (let z = 4, i = 0; z < map.courseEnd + 8; z += 20, i++) {
      const x = i % 2 ? 21 : -14.5, h = 6 + r() * 4;
      B.push([x, -6, z, 9, rd(h), 12, 0xb85a32, 1, 'stone'], [x, rd(h - 6), z, 8, 1.6, 11, 0xe08a4e, 1, 'stone'],
        [x, rd(h - 4.4), z, 7, 2.2, 9.6, 0xc4683a, 1, 'stone']);
    }
    // water towers and signals
    for (let z = 30; z < map.courseEnd; z += 48) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.push([-7.6 + dx, -6, z + dz, .25, 9, .25, 0x5c351d, 1, 'wood']);
      B.push([-7.6, 3, z, 3, 2.8, 3, 0x9a5c33, 1, 'wood'], [-7.6, 5.8, z, 3.4, .4, 3.4, 0x5c351d, 1, 'wood']);
    }
    return map;
  }

  function clockwork() {
    const map = course('clockwork', 'Clockwork Keep', 85, [
      ['floor', 4], ['crush', 5], ['floor', 4], ['steps', 10], ['floor', 4], ['push', 6], ['floor', 4],
      ['split', 10], ['floor', 4], ['drop', 7], ['floor', 4], ['islands', 14], ['floor', 4], ['crush', 5],
      ['floor', 4], ['beam', 10], ['floor', 4], ['spike', 6], ['floor', 4], ['stones', 12], ['floor', 4],
      ['push', 6], ['floor', 4], ['gap', 1.7], ['floor', 4], ['fire', 6], ['floor', 4], ['crush', 5], ['floor', 4],
    ], {
      path: 0x8c6a45, pathKind: 'metal', beam: 0xd39b3b, finish: 0x3a9c79, walk: 0x54443a, walkKind: 'metal',
      rail: 0xe6b54a, wall: 0x4d3a36, wallKind: 'metal', pillar: 0x6b4c36, pit: 0x231a1c, glow: 1,
      t: { bg: 0x3a2730, sky: [0x1d1826, 0xb0673f, 0x35232a], stars: 1, fog: [0x7a4a3a, 28, 115],
        hemi: [0xffe6c2, 0x8a5a48, 1], sun: [0xffc98a, .7, [-10, 20, 6]], floor: 'metal' },
    });
    // Square-toothed gears on the left, clock faces on the right.
    const B = map.boxes;
    for (let z = 10, i = 0; z < map.courseEnd + 6; z += 24, i++) {
      const y = i % 2 ? 1 : 4, c = i % 2 ? 0xd39b3b : 0xa8683a;
      B.push([-10, y - 2.6, z, .7, 5.2, 5.2, c, 1, 'metal'], [-9.6, y - .7, z, .3, 1.4, 1.4, 0x3a2a26, 1, 'metal']);
      for (const [dy, dz] of [[2.6, 0], [-3.4, 0], [-.4, 3], [-.4, -3]]) B.push([-10, y + dy, z + dz, .6, .8, .8, c, 1, 'metal']);
      B.push([-10.6, -6, z, .4, y + 6, .6, 0x3a2a26, 1, 'metal']);
      B.push([19, -6, z + 12, 5, 18, 5, 0x5a4238, 1, 'metal'], [16.44, 7, z + 12, .1, 3.6, 3.6, 0xffe2a4, 1, 'none'],
        [16.36, 8.7, z + 12, .08, 1.4, .18, 0x231a1c, 1, 'none'], [16.36, 8.7, z + 12.5, .08, .18, 1, 0x231a1c, 1, 'none']);
    }
    for (let z = 6; z < map.courseEnd; z += 18) B.push([-.25, 6.4, z, 9.4, .4, .4, 0xd39b3b, 1, 'metal'], [-4.75, -6, z, .4, 12.8, .4, 0x6b4c36, 1, 'metal'], [4.2, -6, z, .4, 12.8, .4, 0x6b4c36, 1, 'metal']);
    return map;
  }

  function orbit() {
    const map = course('orbit', 'Orbit Station', 96, [
      ['floor', 4], ['fire', 6], ['floor', 4], ['islands', 14], ['floor', 4], ['drop', 7], ['floor', 4],
      ['gap', 1.9], ['floor', 4], ['push', 6], ['floor', 4], ['weave', 16], ['floor', 4], ['spike', 6],
      ['floor', 4], ['split', 12], ['floor', 4], ['drop', 6], ['floor', 4], ['stones', 10], ['floor', 4],
      ['crush', 5], ['floor', 4], ['beam', 12], ['floor', 4], ['push', 6], ['floor', 4], ['fire', 6], ['floor', 4],
    ], {
      path: 0x939db0, pathKind: 'metal', beam: 0x5f8dff, finish: 0x2bb58c, walk: 0x55607a, walkKind: 'metal',
      rail: 0x59d8ff, wall: 0x7a849c, wallKind: 'metal', pillar: 0x4a546e, pit: 0x05060f, glow: 1,
      t: { bg: 0x070a1a, sky: [0x03040c, 0x1c2a5c, 0x05060f], stars: 1, fog: [0x101a3c, 45, 170],
        hemi: [0xf4f8ff, 0x6a78b0, 1], sun: [0xffffff, .8, [12, 20, -12]], floor: 'metal' },
    });
    // Habitat modules with solar wings, joined by ring frames around the track.
    const B = map.boxes;
    for (let z = 6, i = 0; z < map.courseEnd + 6; z += 28, i++) {
      const s = i % 2 ? 1 : -1, x = s > 0 ? 18 : -11.5, y = i % 3;
      B.push([x, y, z, 3.4, 3.4, 9, 0xeef1f7, 1, 'metal'], [x, y + .7, z, 3.6, .5, 7, 0x5f8dff, 1, 'none'],
        [x, y + 3.4, z, .4, 2.4, .4, 0x7a849c, 1, 'metal'], [x, y + 5.8, z, 5, .12, 12, 0x23418f, 1, 'metal']);
    }
    for (let z = 0; z < map.courseEnd; z += 16) {
      for (const x of [-4.75, 4.2]) B.push([x, -4, z, .4, 10.4, .8, 0xaeb7c9, 1, 'metal']);
      B.push([-.28, 6.4, z, 9.35, .4, .8, 0xaeb7c9, 1, 'metal'], [-.28, -4.4, z, 9.35, .4, .8, 0xaeb7c9, 1, 'metal'], [-.28, 6.2, z, 7, .1, .2, 0x59d8ff, 1, 'none']);
    }
    return map;
  }

  LM.PROPS = PROPS;
  // A loading hall with two sorting galleries and overhead conveyors.
  function foundry(night=false) {
    const B=[], P=[], S=night?44:18, D={}, iron=0x425564, rust=0xad572d;
    B.push([0,-.25,0,2*S,.25,2*S,0x797b76,0,'concrete']);
    if (night) {
      fence(B,S,0x533b30,-S,10);
      // Loading bays around the original factory. Each side has a second
      // approach to the upper gallery and a sheltered route to the gates.
      for (const d of [-1,1]) {
        const paint=d<0?rust:0x28797e;
        stairs(B,d*21.4,0,0,d>0?'-x':'+x',2,.3,11,paint,'metal',.4);
        for (const z of [-14,14]) {
          B.push([21*d,0,z,3,3,9,paint,0,'metal'],[26*d,0,z+5*d,2,2.6,6,iron,0,'metal']);
          P.push(['barrel',23.5*d,z,0],['crate',19*d,z+6,0],['pallet',25*d,z-3*d,0]);
        }
        for (const x of [-10,10]) {
          B.push([x,0,d*20,10,2.8,.5,iron,0,'metal']);
          for (const a of [-1,1]) B.push([x+4*a,0,25*d,.4,3.2,.4,iron,0,'metal']);
          B.push([x,3.2,d*23,10,.24,7,paint,0,'metal']);
          P.push(['dumpster',x,22*d,0],['crate',x+2,24*d,0]);
        }
        B.push([25*d,0,0,2,2.5,6,paint,0,'metal']);
        // truck yard: container rows with lanes between them, and a guard hut
        for (const [x,z,turn,c] of [[33,-33,0,paint],[39,-24,1,iron],[33,-14,0,iron],[22,-37,1,paint],[11,-34,1,iron],[39,-5,0,paint]])
          B.push([x*d,0,z*d,turn?7:2.6,2.8,turn?2.6:7,c,0,'metal']);
        cabin(B,37*d,14*d,7,6,'ew',paint);
        P.push(['barrel',36*d,-30*d,0],['crate',28*d,-36*d,0],['tire',30*d,-22*d,0],['pallet',35*d,5*d,0]);
      }
      chaseCover(B,D,[['hut',1,31,0], ['pen',0,-28,1], ['pen',-17,-32,2], ['pen',21,29,0], ['hut',-33,-29,1], ['hut',37,25,0], ['window',-1,17,2], ['window',2,-14,1], ['window',27,6,2],
      ['pallet',-18,10,3], ['pallet',-27,-6,2], ['pallet',-16,29,2], ['pallet',24,-25,1]],0x4d5a63,'metal');
      yards(B,D,'shift',YARDS.shift);
    }
    else for (const d of [-1,1]) B.push([0,0,d*S,36,7,.3,iron,0,'metal'],[d*S,0,0,.3,7,36,iron,0,'metal']);
    for (const d of [-1,1]) {
      const accent=d<0?rust:0x28797e;
      B.push([12*d,3,0,10,.3,26,iron,0,'metal'],[0,3,8*d,14,.3,3,accent,0,'metal']);
      for (const z of [-11,11]) {
        stairs(B,2.6*d,0,z,d>0?'+x':'-x',2,.3,11,accent,'metal',.4);
        B.push([14*d,0,z,1,3,1,iron,0,'metal']);
        P.push(['crate',11*d,z,0,3.3],['barrel',12*d,z,0,3.3],['pallet',10*d,z,0]);
      }
      for (const z of [-5,5]) {
        B.push([10*d,0,z,6,3,.4,accent,0,'metal'],[13*d,3.3,z,.35,2.4,5,accent,0,'metal']);
        P.push(['spool',11*d,z+1.5,0],['barrel',8*d,z-1,0],['crate',15*d,z,0,3.3],['bucket',11*d,z,0,3.3]);
      }
      B.push([4*d,0,2*d,1.8,2.7,7,accent,0,'metal'],[0,0,5*d,4,2.1,1.3,iron,0,'metal']);
      P.push(['crate',2*d,2*d,0],['crate',2*d,2*d,0,1],['tire',-2*d,3*d,0],['barrel',6*d,-4*d,0],
        ['pallet',9*d,1,0,3.3],['radio',9*d,1,0,3.44],['gascan',15*d,-1,0,3.3],['crate',4*d,8*d,0,3.3]);
    }
    const def={title:night?'Night Shift':'The Foundry', boxes:B,props:P,levels:[0,3.3],climbs:B.climbs,
      bounds:[.4-S,S-.4,.4-S-(night?10:0),S-.4+(night?10:0)],
      spawns:[[-10,0],[10,0],[-6,6],[6,-6],[0,0],[0,12],[0,-12],[-9,8,3.3],[9,-8,3.3],[0,8,3.3],[0,-8,3.3],[12,0,3.3]],
      theme:{bg:0x99bfd2,sky:[0x4772a0,0xffd59a,0x798790],fog:[0xcedbea,30,80],hemi:[0xffffff,0x88919a,1],sun:[0xffe3ad,.85,[12,18,7]],floor:'concrete'}};
    if (night) Object.assign(def,{ yards:D.yards,halls:D.halls,vaults:D.vaults,pallets:D.pallets,
      theme:{night:1,bg:0x080d19,sky:[0x02030a,0x182438,0x080d19],fog:[0x080d19,3,21],hemi:[0x91a4da,0x151426,.55],sun:[0x94aaff,.25,[8,20,9]],floor:'concrete'},
      lamps:[[-10,0,2.6],[10,0,2.6],[0,-8,5.8],[0,8,5.8],...(D.lamps||[])],
      gates:[-S,S].map(z=>[0,0,z,4.9,3,.3,0x6b4b2a]),exitZ:-S-3,
      killerSpawn:[[-41,-41],[41,41],[-41,41],[41,-41]], spawns:[[-2,-1],[2,1],[0,0],[0,2],[0,-2],[-2,0],[2,0],[-1,-3],[1,3],[-1,1],[1,-1],[-1,2]],
      fuseSpots:[[24,-6],[-24,6],[7,23],[-7,-23],[17,-23],[-17,23],[-15,2],[15,-2],[6,6],[-6,-6],[12,15],[-12,-15],[0,8,3.3],[0,-8,3.3],[-15,-9,3.3],[15,9,3.3],[37,15.6],[-37,-15.6],[28,-29],[-28,29],[17,40],[-17,-40]]});
    return def;
  }

  function huntingGround(timber) {
    const B=[], P=[], trees=[], S=timber?50:47, D={}, stone=0x66616b, oak=0x855437;
    const box=(x,y,z,w,h,d,color,kind)=>B.push([x,y,z,w,h,d,color,0,kind||(timber?'wood':'stone')]);
    box(0,-.25,0,S*2,.25,S*2,timber?0x544731:0x343c37,'grass');
    fence(B,S,0x43342c,-S,10);
    const spots=[], lamps=[];
    if (timber) {
      // Sawmill with parallel log racks, an open underpass and a high transfer bridge.
      for (const d of [-1,1]) {
        box(14*d,3,0,12,.3,15,oak);
        for (const x of [9,19]) for (const z of [-6,6]) box(x*d,0,z,.6,3,.6,0x4d392f);
        for (const z of [-7.5,7.5]) {
          stairs(B,13*d,0,z+Math.sign(z)*4.4,z>0?'-z':'+z',2,.3,11,oak,'wood',.4);
          box(17*d,3.3,z*.96,5,2.5,.3,0x6b402b);
        }
        box(15*d,0,0,8,2.6,.45,oak);
        box(17*d,3.3,1,1,2.4,6,0x51443b);
        cabin(B,d*23,d*22,9,8,'ns',oak);
        for (const x of [-10,6,16]) {
          const z=d*(17+(x===6?6:0));
          box(x,0,z,7,1.8,2.4,0x67452e);
          for (let j=-2;j<=2;j++) P.push(['log',x+j*1.35,z,1,1.8]);
          P.push(['stump',x+4,z+2,0],['barrel',x-4,z-1,0]);
        }
        P.push(['spool',10*d,4,0,3.3],['crate',15*d,-4,0,3.3],['tractor',d*26,-9*d,1]);
        spots.push([13*d,2,3.3],[25*d,23*d],[26*d,6],[9*d,-4],[5*d,28*d],[20*d,-22*d]);
        lamps.push([13*d,0,6],[23*d,22*d,2]);
      }
      box(0,3,0,16,.3,3.5,oak);
      for (const z of [-1.7,1.7]) box(0,3.3,z,12,.8,.12,0x583e30);
      // Outer yards: a drying shed and more stacked timber on each side.
      const sheds=[];
      for (const d of [-1,1]) {
        cabin(B,42*d,-10*d,8,9,'ew',0x6b402b); sheds.push([42*d-4,42*d+4,-10*d-4.5,-10*d+4.5]);
        for (const [x,z] of [[36,20],[40,34],[18,38],[30,-38]]) { box(x*d,0,z*d,7,2.2,2.2,0x67452e); sheds.push([x*d-3.5,x*d+3.5,z*d-1.1,z*d+1.1]); }
        spots.push([42*d,-12*d],[43*d,24*d],[14*d,43*d],[34*d,-32*d]);
      }
      const cover=chaseCover(B,D,[['hut',-2,10,0], ['hut',1,-10,0], ['hut',-26,-1,2], ['pen',-7,28,2], ['pen',27,-2,0], ['pen',-13,-27,1], ['pen',9,-30,2], ['window',-19,14,1], ['window',12,3,2],
      ['window',13,25,3], ['window',26,-18,2], ['pallet',26,13,0], ['pallet',-34,13,3], ['pallet',-26,31,0], ['pallet',-30,-20,1,true]],0x6b4a34,'wood');
      cover.push(...yards(B,D,'timber',YARDS.timber));
      forest(trees,105,719,[2-S,S-2,2-S,S-2],[...cover,...sheds,...spots.map(([x,z])=>[x,x,z,z]),[-28,28,-28,28],[-5,5,-S,S],[2-S,8-S,2-S,8-S],[S-8,S-2,S-8,S-2]]);
    } else {
      // A ruined nave. Stairs at both ends lead to the choir galleries.
      for (const d of [-1,1]) {
        box(0,3,12*d,21,.3,6,stone);
        for (const x of [-8,8]) {
          stairs(B,x,0,4.6*d,d>0?'+z':'-z',1.8,.3,11,stone,'stone',.4);
          box(x,0,13*d,1,3,1,stone);
        }
        for (const z of [-12,-4,4,12]) {
          box(11*d,0,z,1.2,6.5,4,stone);
          box(11*d,6.5,z,1.6,.35,4.4,0x949080);
          box(5*d,0,z,1,6,1,0x89847b);
        }
        for (const z of [-8,0,8]) box(11*d,4.8,z,1,1.3,4,stone);
        box(0,0,15*d,14,6,.6,stone);
        box(0,3.3,12*d,4,1.3,1,0x989188);
        for (const x of [-19,19]) {
          box(x,0,18*d,8,2.6,.5,stone);
          box(x+3*d,0,21*d,.5,2.6,6,stone);
          box(x,0,24*d,6,1.2,1.5,0x86827e);
        }
        for (let i=0;i<4;i++) {
          const x=(16+i*3)*d;
          for (const z of [-10,-3,5,12]) {
            box(x,0,z,1.45,1.2+(i%2)*.6,.5,0x817e78);
            box(x,0,z-1,1.45,.3,1.6,stone);
          }
        }
        P.push(['bench',3*d,6,0],['bench',3*d,-6,0],['crate',6*d,13*d,0,3.3],['rock',9*d,22*d,0]);
        spots.push([4*d,12*d,3.3],[0,12*d],[19*d,21*d],[22*d,1],[7*d,27*d],[14*d,-14*d]);
        lamps.push([0,10*d,5.5],[18*d,20*d,2.8]);
        // Outer grounds: a burial vault, broken cloister walls and two rows of table tombs.
        cabin(B,39*d,8*d,8,7,'ew',stone);
        for (const [x,z,w,l] of [[35,-14,.6,9],[41,-26,8,.6],[30,-34,.6,8],[14,-36,9,.6],[36,28,8,.6]]) box(x*d,0,z*d,w,2.6,l,stone);
        for (let i=0;i<4;i++) box((14+i*5)*d,0,40*d,2.2,1.1,1.1,0x817e78);
        spots.push([39*d,9.8*d],[40*d,-32*d],[22*d,-40*d],[42*d,36*d]);
      }
      chaseCover(B,D,[['pen',5,-22,1], ['hut',-2,22,2], ['hut',-29,19,3], ['pen',31,-2,3], ['pen',-17,-30,0], ['pen',-16,30,0], ['hut',-34,3,1], ['window',18,14,2], ['window',-29,-15,2],
      ['window',26,-21,3], ['window',14,31,2], ['pallet',34,16,2], ['pallet',30,33,0], ['pallet',6,-38,3]],0x716b76,'stone');
      yards(B,D,'abbey',YARDS.abbey);
    }
    const bg=timber?0x151413:0x100e20;
    return {title:timber?'Last Cut Mill':'Ashfall Abbey',yards:D.yards,halls:D.halls,vaults:D.vaults,pallets:D.pallets,boxes:B,props:P,trees,lamps:[...lamps,...(D.lamps||[])],climbs:B.climbs,levels:[0,3.3],
      bounds:[.4-S,S-.4,-S-9.6,S+9.6],gates:[-S,S].map(z=>[0,0,z,4.9,3,.3,0x6b4b2a]),exitZ:-S-3,
      fuseSpots:spots,killerSpawn:[[-S+3,-S+3],[S-3,S-3]],
      spawns:Array.from({length:16},(_,i)=>[(i%4-1.5)*1.65,(Math.floor(i/4)-1.5)*1.65]),
      theme:{night:1,moon:1,bg,sky:timber?[0x171212,0x412c23,bg]:[0x09061f,0x24243c,bg],
        fog:[bg,4,26],hemi:[timber?0xb19b80:0x9aa4de,0x191526,.6],sun:[0xb2bfea,.28,[-9,20,6]],floor:'grass'}};
  }

  LM.MAPS = { abbey:()=>huntingGround(false), timber:()=>huntingGround(true), shift:()=>foundry(true), house, office, manor, roof, yard, plaza, camp, farm, lava, sky, relay, harbor };
  LM.MAP_MODES = { ph: ['manor'], bomb: [], trash: [], slash: ['camp', 'farm','shift','abbey','timber'], mur: ['manor', 'house', 'office'], dr: ['lava', 'sky', 'relay', 'harbor'], gw: ['gwbeach', 'gwredux', 'gwwest', 'gwcliff'] };
  LM.MAP_TITLES = { abbey:'Ashfall Abbey', timber:'Last Cut Mill', shift:'Night Shift', house: 'Maple Street House', office: 'Brightside Offices', manor: 'Ravenhill Manor', roof: 'Sunset Rooftop', yard: 'Dockside Yard', plaza: 'Market Square', camp: 'Hollow Pines Camp', farm: 'Blackwood Farm', lava: 'Molten Run', sky: 'Sky Run', relay: 'Neon Relay', harbor: 'Breakwater' };
  Object.assign(LM.MAPS, { glacier, temple, canyon, clockwork, orbit });
  LM.MAP_MODES.dr.push('glacier', 'temple', 'canyon', 'clockwork', 'orbit');
  Object.assign(LM.MAP_TITLES, { glacier: 'Glacier Run', temple: 'Sunken Temple', canyon: 'Canyon Express', clockwork: 'Clockwork Keep', orbit: 'Orbit Station' });
  LM.rng = rng;
  // building kit for other map files (signatures stay stable; new params are optional and go last)
  LM.MAPKIT = { rng, seg, building, furnish, cabin, forest, fence, stairs, slab, cutRect, bx, railHole, mound, watchtower, rd, PROPS, FURN };
})();
