import type { CarConfig } from './Car'

/**
 * Everything the lobby offers: cars, tracks and cups. Tracks not marked built
 * appear in the menus but can't be raced yet.
 */
export interface CarInfo {
  id: string
  name: string
  blurb: string
  /** Asset name; `file` is loaded on demand, the rest come with the game. */
  model: string
  file?: string
  hq?: boolean
  /** Its body material, by name: repainted in the chosen colour. Without it the car keeps its own paint (a livery). */
  paint?: string
  /** The model is built facing backwards: turn it round. */
  turn?: boolean
  /** Paint tints the body's own texture instead of replacing it (one texture for the whole car). */
  tint?: boolean
  /** Parts of the downloaded scene that aren't the car (a showroom floor, a fake shadow), by node name. */
  drop?: string
  /** Who made the model, for the credits. */
  credit?: string
  /** Nodes that are wheels but aren't called so (by name): they're gathered and split into four wheels that spin. */
  wheels?: string
  stats: Partial<CarConfig>
  /** 1–5 for the bars on the car screen. */
  bars: { speed: number; accel: number; grip: number; drift: number }
}

export const CARS: CarInfo[] = [
  { id: 'rotor', name: 'Zephyr', blurb: 'The all-rounder: short, round and eager. Nothing to hide behind, nothing to fear.', model: 'carZephyr', file: 'cars/cartoon.glb', hq: true, paint: '488_PAINT', drop: 'shadow', credit: '"Modern Cartoon Sports Car" by RCC Design (CC BY)', stats: {}, bars: { speed: 3, accel: 3, grip: 3, drift: 3 } },
  { id: 'stiletto', name: 'Stiletto V12', blurb: 'The fastest car here, and brutal off the line. Heavy to turn.', model: 'carStiletto', file: 'car_aventador.glb', hq: true, tint: true, paint: '_Lamborghini_AventadorLamborghini_Aventador_BodySG', stats: { maxSpeed: 69, acceleration: 34, turnSpeed: 2.35, driftFactor: 0.3 }, bars: { speed: 5, accel: 5, grip: 2, drift: 2 } },
  { id: 'aurora', name: 'Vortex SR', blurb: 'A hypercar on slicks. Glued to the road, sharp into every bend.', model: 'carVortex', file: 'cars/sr8.glb', hq: true, paint: 'BODY', wheels: '^(R?TIRE|ROT)', credit: '"Supercar" by SINNIK (CC BY)', stats: { maxSpeed: 62.5, acceleration: 32, turnSpeed: 2.85, driftFactor: 0.17 }, bars: { speed: 2, accel: 4, grip: 5, drift: 1 } },
  { id: 'goblin', name: 'Goblin V12', blurb: 'A green missile. Huge top end, takes a while to get there.', model: 'carGoblin', file: 'cars/goblin.glb', hq: true, paint: 'car_body', drop: 'shadow|clearcoat', credit: '"Fictional supercar - V12 Goblin" by ollitei (CC BY)', stats: { maxSpeed: 70, acceleration: 27, turnSpeed: 2.45, driftFactor: 0.24 }, bars: { speed: 5, accel: 2, grip: 3, drift: 3 } },
  { id: 'cheetah', name: 'Cheetah', blurb: 'Eighties wedge, all angles. Loose at the back: slide it and it flies.', model: 'carCheetah', file: 'cars/cheetah.glb', hq: true, paint: 'Cheetah_Body', drop: 'shadow', credit: '"Generic Supercar Cheetah" by mk2design (CC BY)', stats: { maxSpeed: 65, acceleration: 29, turnSpeed: 2.75, driftFactor: 0.34 }, bars: { speed: 4, accel: 3, grip: 2, drift: 5 } },
  { id: 'mohawk', name: 'Mohawk', blurb: 'Big engine, big tyres, big slides. Brutal off the line.', model: 'carMohawk', file: 'cars/mohawk.glb', hq: true, paint: 'Paintjob', turn: true, drop: 'smokewall|plattform|board|scherbe|fan', credit: '"Rayback Mohawk" by Swiss_Fox (CC BY)', stats: { maxSpeed: 64, acceleration: 35, turnSpeed: 2.5, driftFactor: 0.32 }, bars: { speed: 3, accel: 5, grip: 2, drift: 4 } },
  { id: 'patriot', name: 'Patriot XR', blurb: 'A race car with plates. Stuck to the road, sharp as a knife.', model: 'carPatriot', file: 'cars/patriot.glb', hq: true, paint: 'Paintjob', turn: true, drop: 'board|d2fence|block|klotz|rack', credit: '"Patriot P10-XR" by Swiss_Fox (CC BY)', stats: { maxSpeed: 63.5, acceleration: 31, turnSpeed: 2.95, driftFactor: 0.15 }, bars: { speed: 3, accel: 4, grip: 5, drift: 1 } },
  { id: 'coupe', name: 'Meridian GT', blurb: 'The grand tourer. Smooth, steady, quick everywhere.', model: 'carCoupe', file: 'cars/coupe.glb', hq: true, turn: true, paint: 'car-body', credit: '"Generic Sport Coupe Car" by mmcworks (CC BY)', stats: { maxSpeed: 66, acceleration: 30, turnSpeed: 2.65, driftFactor: 0.22 }, bars: { speed: 4, accel: 3, grip: 4, drift: 2 } },
]

export interface TrackInfo {
  id: string
  name: string
  blurb: string
  /** Tile colours. */
  tint: [string, string]
  /** Can be raced now. */
  built?: boolean
}

export const TRACKS: TrackInfo[] = [
  { id: 'bay', name: 'Cosmos Bay', blurb: 'From the seafront up onto a viaduct high over open water.', tint: ['#ff9a5a', '#2a6fb0'], built: true },
  { id: 'jungle', name: 'Rainforest Run', blurb: 'Behind the falls, over the rope bridge. The rain turns it to mud.', tint: ['#57d47a', '#0c4a2c'], built: true },
  { id: 'blossom', name: 'Blossom Pass', blurb: 'Red gates, cherry trees and long drifts over a mountain at dusk.', tint: ['#ff8ab4', '#6a2a54'], built: true },
  { id: 'neon', name: 'Neon City', blurb: 'Wet streets and an expressway. The last lap goes dark.', tint: ['#ff3fb4', '#1a0f4a'], built: true },
  { id: 'deep', name: 'Deep Blue', blurb: 'A glass tunnel through coral, wrecks and something huge. The power is failing.', tint: ['#2fd6d0', '#063a4e'], built: true },
  { id: 'volcano', name: 'Volcano Run', blurb: 'Into the mountain, up the spiral inside the cone, and out on the eruption. It blows harder every lap.', tint: ['#ff5a1f', '#3a0e06'], built: true },
  { id: 'bobsleigh', name: 'Bobsleigh Peak', blurb: 'Banked ice, a leap over the ravine, and the cog railway back up.', tint: ['#d9ecff', '#4a6fd0'], built: true },
  { id: 'sky', name: 'Sky Islands', blurb: 'A glass highway above the clouds, and leaps across open air.', tint: ['#8fd6ff', '#f0a070'], built: true },
  { id: 'carnival', name: 'Midnight Carnival', blurb: 'The circus is on the move: race two trains across the desert at night, over the roofs, through the big top and round the Ferris wheel.', tint: ['#ffd24a', '#40106a'], built: true },
  { id: 'dam', name: 'The Great Dam', blurb: 'The gates open and the river comes for the road.', tint: ['#7fb0c8', '#1c3444'], built: true },
  { id: 'cranes', name: 'Skyline Cranes', blurb: 'Scaffolding, swinging beams and rooftop jumps.', tint: ['#ffb03a', '#2a3448'], built: true },
  { id: 'mars', name: 'Mars Colony', blurb: 'Down the mine on the haul road, or chance the robots\' half-built bridge across it. Low gravity, a rift and a mesa to fly.', tint: ['#ff7a4a', '#5a1c10'], built: true },
  { id: 'manor', name: 'Hollow Manor', blurb: 'The house has turned over: up the wall and across the ceiling of the Long Gallery, the dining room hanging over your head.', tint: ['#8a7ad0', '#1c1630'], built: true },
  { id: 'galleon', name: 'Ghost Galleon Bay', blurb: 'A midnight race through the decks of sunken ships.', tint: ['#4ad0b0', '#0c2030'], built: true },
  { id: 'solar', name: 'Solar Crown', blurb: 'A gold road skimming the surface of a star.', tint: ['#ffcf4a', '#a02a08'], built: true },
  { id: 'storm', name: 'Storm Coast', blurb: 'Cliffs, a lighthouse and the sea bridge. The storm builds every lap.', tint: ['#7ab4d8', '#141c2a'], built: true },
  { id: 'desert', name: 'Desert Run', blurb: 'The sand takes the road back a little more every lap, and the dust storm on the horizon is coming for you.', tint: ['#f0a040', '#5a2a10'], built: true },
  { id: 'splash', name: 'Splash Falls', blurb: 'A water park in the sun, and the cars ride the slides. The water rises every lap.', tint: ['#2ad0ff', '#0a4a7a'], built: true },
  { id: 'tornado', name: 'Tornado Plains', blurb: 'Farm roads under a black sky, and a tornado that never takes the same path twice.', tint: ['#f0c040', '#2a2418'], built: true },
]

/** The original full journey through every biome. */
export const GRAND_TOUR: TrackInfo = {
  id: 'tour', name: 'Grand Tour', blurb: 'The full journey: sea, moon, volcano, snow, sky and city in one lap.', tint: ['#ff3b6b', '#25d9ff'], built: true,
}

export interface CupInfo { id: string; name: string; tagline: string; color: string; races: string[] }

export const CUPS: CupInfo[] = [
  { id: 'comet', name: 'Comet Cup', tagline: 'Places you know, pushed further. Learn to drift, cut and recover.', color: '#ff7a3a', races: ['bay', 'jungle', 'blossom', 'neon'] },
  { id: 'nova', name: 'Nova Cup', tagline: 'The road stops being a road: lava, ice and open air.', color: '#25d9ff', races: ['deep', 'volcano', 'bobsleigh', 'sky'] },
  { id: 'eclipse', name: 'Eclipse Cup', tagline: 'Built by people, and falling apart around you.', color: '#c05cff', races: ['carnival', 'dam', 'cranes', 'mars'] },
  { id: 'frontier', name: 'Frontier Cup', tagline: 'Wild country: the sand, the water and the sky itself come for you.', color: '#5ad08a', races: ['desert', 'splash', 'tornado'] },
  { id: 'supernova', name: 'Supernova Cup', tagline: 'Haunted, sunken, storm-lashed, then a crown in space.', color: '#ffcf4a', races: ['manor', 'galleon', 'storm', 'solar'] },
]

export const trackById = (id: string): TrackInfo => (id === GRAND_TOUR.id ? GRAND_TOUR : TRACKS.find((t) => t.id === id)!)

export type CupTrophy = 'gold' | 'silver' | 'bronze'
const TROPHY_KEY = 'nitro-cosmos-cups'
const CAR_KEY = 'nitro-cosmos-car'

export function cupTrophies(): Record<string, CupTrophy> {
  try { return JSON.parse(localStorage.getItem(TROPHY_KEY) ?? '{}') as Record<string, CupTrophy> } catch { return {} }
}

export function saveTrophy(cup: string, trophy: CupTrophy): void {
  const all = cupTrophies()
  const rank = { bronze: 1, silver: 2, gold: 3 }
  if (all[cup] && rank[all[cup]!] >= rank[trophy]) return
  all[cup] = trophy
  try { localStorage.setItem(TROPHY_KEY, JSON.stringify(all)) } catch { /* storage blocked */ }
}

/** A cup opens once the one before it has any trophy. */
export function cupOpen(index: number): boolean {
  return index === 0 || !!cupTrophies()[CUPS[index - 1]!.id]
}

export function savedCar(): CarInfo {
  let id: string | null = null
  try { id = localStorage.getItem(CAR_KEY) } catch { /* storage blocked */ }
  return CARS.find((c) => c.id === id) ?? CARS[0]!
}
export function saveCar(id: string): void {
  try { localStorage.setItem(CAR_KEY, id) } catch { /* storage blocked */ }
}
