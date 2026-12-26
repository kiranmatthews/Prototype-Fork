import type {SpriteFireSpec} from '../spriteFire';

// The game and the archived source viewer share the exhibit order and colours.
// Only the viewer uses the old family and hue settings.
export const EXHIBITS=[
  {arrangement:'torch',family:'narrow',hue:0,name:'Golden torch',tag:'THE ORIGINAL',colour:'#ffbb61',description:'A steady hot foot feeds thin orange sheets. The upper material rises, tears and fades into red.'},
  {arrangement:'bonfire',family:'basin',hue:0,name:'Basin flame',tag:'ONE BURNING BED',colour:'#ff7655',description:'A broad bed of coals feeds a cluster of flames that join, split and curl over the basin.'},
  {arrangement:'wall',family:'broad',hue:.025,name:'Solar curtain',tag:'LINE OF FIRE',colour:'#ffe485',description:'Overlapping tongues form a low curtain along the temple altar. Neighbouring flames rise and break at different times.'},
  {arrangement:'ring',family:'narrow',hue:.25,name:'Alchemist’s ring',tag:'CLOSED CIRCUIT',colour:'#adf363',description:'Ten green flames burn independently in small cups around an open centre.'},
  {arrangement:'jet',family:'narrow',hue:.49,name:'Blue jet',tag:'UNDER PRESSURE',colour:'#84baff',description:'A continuous sideways stream from the fire trap. Its hot source stays at the mouth while the flame flows outward.'},
  {arrangement:'wisp',family:'narrow',hue:.41,name:'Spirit flame',tag:'SLOW BURN',colour:'#7bf1dc',description:'A slender cyan flame rises slowly inside the lantern. Watch the tips separate above the luminous core.'},
  {arrangement:'vortex',family:'narrow',hue:.69,name:'Violet spiral',tag:'UPWARD CURRENT',colour:'#c9a0ff',description:'Five violet flames orbit a rising column. Offset phases and circular motion create a twisting plume.'},
  {arrangement:'embers',family:'broad',hue:.86,name:'Rose firebed',tag:'LOW BURN',colour:'#ff9ac7',description:'A low bed of rose-coloured fire burns among the split logs.'},
] satisfies (SpriteFireSpec&{name:string;tag:string;colour:string;description:string})[];

export type FireArrangement=(typeof EXHIBITS)[number]['arrangement'];
