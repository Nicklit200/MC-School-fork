export interface Setup {
  car:number; paint:number; decal:number; parts:boolean[]; level:number; mode:string;
}
export interface Hud {
  meters:number; speed:number; near:number; top:number; gap:number; message:string; combo:number;
}
export function drive(canvas:HTMLCanvasElement, setup:Setup, keys:Set<string>, tick:(data:Hud)=>void, finish:(data:Hud,won:boolean)=>void):()=>void;
export const colors:string[];
