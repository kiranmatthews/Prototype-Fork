import type {JungleAssetSpec} from './jungleAssets';
export const COUNTRY_CLUB_ASSETS={
 countryoak:{file:'../country-club-art/oak',label:'Sculpted oak',size:[18,10.98184,9.31545],wind:true,lod:true,distanceLod:true,cellSize:70,lodRange:[80,130],normalStrength:0,doubleSided:false},
 countryumbrellapine:{"file": "../country-club-art/umbrella-pine", "label": "Sculpted umbrella pine", "size": [17.0, 12.61267, 16.07851], "wind": true, "lod": true, "distanceLod": true, "cellSize": 70, "lodRange": [95, 155], "normalStrength": 0, "doubleSided": false},
} as const satisfies Record<string,JungleAssetSpec>;
