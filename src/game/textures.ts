import * as THREE from 'three';

export interface GameTextureSet {
  concreteWall: THREE.CanvasTexture;
  corrugatedMetal: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lobbyPlatform: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createGameTextures(maxAnisotropy: number): GameTextureSet {
  // 1. Weathered Tactical Concrete
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#8b908f';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 115 + Math.floor(Math.random() * 45);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v})`;
    cCtx.fillRect(x, y, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(40,45,48,0.28)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(4, 4, 248, 120);
  cCtx.strokeRect(4, 132, 248, 120);
  const concreteWall = new THREE.CanvasTexture(cCanvas);
  concreteWall.colorSpace = THREE.SRGBColorSpace;
  concreteWall.wrapS = THREE.RepeatWrapping;
  concreteWall.wrapT = THREE.RepeatWrapping;
  concreteWall.anisotropy = maxAnisotropy;

  // 2. Corrugated Shipping Container Steel
  const [mCanvas, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#c8d1d9';
  mCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    mCtx.fillStyle = 'rgba(0,0,0,0.22)';
    mCtx.fillRect(x, 0, 6, 256);
    mCtx.fillStyle = 'rgba(255,255,255,0.18)';
    mCtx.fillRect(x + 6, 0, 4, 256);
  }
  mCtx.fillStyle = 'rgba(30,30,30,0.14)';
  mCtx.fillRect(0, 124, 256, 8);
  const corrugatedMetal = new THREE.CanvasTexture(mCanvas);
  corrugatedMetal.colorSpace = THREE.SRGBColorSpace;
  corrugatedMetal.wrapS = THREE.RepeatWrapping;
  corrugatedMetal.wrapT = THREE.RepeatWrapping;
  corrugatedMetal.anisotropy = maxAnisotropy;

  // 3. Military Supply Crate Wood
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#8b633d';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = y % 64 === 0 ? 'rgba(60,36,16,0.22)' : 'rgba(160,115,65,0.14)';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = 'rgba(25,15,5,0.45)';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  wCtx.strokeStyle = '#3c2a18';
  wCtx.lineWidth = 14;
  wCtx.strokeRect(7, 7, 242, 242);
  wCtx.beginPath();
  wCtx.moveTo(12, 12);
  wCtx.lineTo(244, 244);
  wCtx.stroke();
  const crateWood = new THREE.CanvasTexture(wCanvas);
  crateWood.colorSpace = THREE.SRGBColorSpace;
  crateWood.anisotropy = maxAnisotropy;

  // 4. Soft Radial Contact Shadow
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 5. Lobby Tactical Platform Ring Texture
  const [pCanvas, pCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#18202c';
  pCtx.fillRect(0, 0, 512, 512);
  pCtx.strokeStyle = 'rgba(245,158,11,0.55)';
  pCtx.lineWidth = 4;
  pCtx.beginPath();
  pCtx.arc(256, 256, 224, 0, Math.PI * 2);
  pCtx.stroke();
  pCtx.strokeStyle = 'rgba(6,182,212,0.35)';
  pCtx.lineWidth = 2;
  pCtx.beginPath();
  pCtx.arc(256, 256, 178, 0, Math.PI * 2);
  pCtx.stroke();
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    pCtx.strokeStyle = a % 6 === 0 ? 'rgba(245,158,11,0.7)' : 'rgba(148,163,184,0.22)';
    pCtx.lineWidth = a % 6 === 0 ? 3 : 1.5;
    pCtx.beginPath();
    pCtx.moveTo(256 + Math.cos(ang) * 190, 256 + Math.sin(ang) * 190);
    pCtx.lineTo(256 + Math.cos(ang) * 212, 256 + Math.sin(ang) * 212);
    pCtx.stroke();
  }
  const lobbyPlatform = new THREE.CanvasTexture(pCanvas);
  lobbyPlatform.colorSpace = THREE.SRGBColorSpace;
  lobbyPlatform.anisotropy = maxAnisotropy;

  return {
    concreteWall,
    corrugatedMetal,
    crateWood,
    contactShadow,
    lobbyPlatform,
    dispose: () => {
      concreteWall.dispose();
      corrugatedMetal.dispose();
      crateWood.dispose();
      contactShadow.dispose();
      lobbyPlatform.dispose();
    },
  };
}
