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
  { id: 'aurora', name: 'Vortex SR', blurb: 'A hypercar on slicks. Glued to the road, sharp into every bend.', model: 'carVortex', file: 'cars/sr8.glb', hq: true, turn: true, paint: 'BODY', wheels: '^(R?TIRE|ROT)', credit: '"Supercar" by SINNIK (CC BY)', stats: { maxSpeed: 62.5, acceleration: 32, turnSpeed: 2.85, driftFactor: 0.17 }, bars: { speed: 2, accel: 4, grip: 5, drift: 1 } },
  { id: 'goblin', name: 'Goblin V12', blurb: 'A green missile. Huge top end, takes a while to get there.', model: 'carGoblin', file: 'cars/goblin.glb', hq: true, paint: 'car_body', drop: 'shadow|clearcoat', credit: '"Fictional supercar - V12 Goblin" by ollitei (CC BY)', stats: { maxSpeed: 70, acceleration: 27, turnSpeed: 2.45, driftFactor: 0.24 }, bars: { speed: 5, accel: 2, grip: 3, drift: 3 } },
  { id: 'cheetah', name: 'Cheetah', blurb: 'Eighties wedge, all angles. Loose at the back: slide it and it flies.', model: 'carCheetah', file: 'cars/cheetah.glb', hq: true, paint: 'Cheetah_Body', drop: 'shadow', credit: '"Generic Supercar Cheetah" by mk2design (CC BY)', stats: { maxSpeed: 65, acceleration: 29, turnSpeed: 2.75, driftFactor: 0.34 }, bars: { speed: 4, accel: 3, grip: 2, drift: 5 } },
  { id: 'mohawk', name: 'Mohawk', blurb: 'Big engine, big tyres, big slides. Brutal off the line.', model: 'carMohawk', file: 'cars/mohawk.glb', hq: true, paint: 'Paintjob', turn: true, drop: 'smokewall|plattform|board|scherbe|fan', credit: '"Rayback Mohawk" by Swiss_Fox (CC BY)', stats: { maxSpeed: 64, acceleration: 35, turnSpeed: 2.5, driftFactor: 0.32 }, bars: { speed: 3, accel: 5, grip: 2, drift: 4 } },
  { id: 'patriot', name: 'Patriot XR', blurb: 'A race car with plates. Stuck to the road, sharp as a knife.', model: 'carPatriot', file: 'cars/patriot.glb', hq: true, paint: 'Paintjob', turn: true, drop: 'board|d2fence|block|klotz|rack', credit: '"Patriot P10-XR" by Swiss_Fox (CC BY)', stats: { maxSpeed: 63.5, acceleration: 31, turnSpeed: 2.95, driftFactor: 0.15 }, bars: { speed: 3, accel: 4, grip: 5, drift: 1 } },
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
  { id: 'dam', name: 'The Great Dam', blurb: 'The gates open and the river comes for the road.', tint: ['#7fb0c8', '#1c3444'], built: true },
  { id: 'cranes', name: 'Skyline Cranes', blurb: 'Scaffolding, swinging beams and rooftop jumps.', tint: ['#ffb03a', '#2a3448'], built: false },
  { id: 'mars', name: 'Mars Colony', blurb: 'Down the mine on the haul road, or chance the robots\' half-built bridge across it. Low gravity, a rift and a mesa to fly.', tint: ['#ff7a4a', '#5a1c10'], built: false },
  { id: 'manor', name: 'Hollow Manor', blurb: 'The house has turned over: up the wall and across the ceiling of the Long Gallery, the dining room hanging over your head.', tint: ['#8a7ad0', '#1c1630'], built: true },
  { id: 'galleon', name: 'Ghost Galleon Bay', blurb: 'A midnight race through the decks of sunken ships.', tint: ['#4ad0b0', '#0c2030'], built: true },
  { id: 'solar', name: 'Solar Crown', blurb: 'A gold road skimming the surface of a star.', tint: ['#ffcf4a', '#a02a08'], built: false },
  { id: 'storm', name: 'Storm Coast', blurb: 'Cliffs, a lighthouse and the sea bridge. The storm builds every lap.', tint: ['#7ab4d8', '#141c2a'], built: false },
  { id: 'desert', name: 'Desert Run', blurb: 'The sand takes the road back a little more every lap, and the dust storm on the horizon is coming for you.', tint: ['#f0a040', '#5a2a10'], built: true },
  { id: 'clock', name: 'Clockwork Tower', blurb: 'Inside a clock the size of a cathedral: gears in the road that carry you or hold you back, a pendulum for a bridge, and a spiral down the mainspring.', tint: ['#f0b040', '#2a1a0c'], built: true },
  { id: 'beanstalk', name: 'Beanstalk', blurb: 'Twice round a beanstalk as tall as a mountain, over leaves that bob like springs, through a castle on the clouds and all the way back down.', tint: ['#6ad84a', '#2a5ab0'], built: true },
  { id: 'saltmirror', name: 'Salt Mirror', blurb: 'Race on the sky. Every car cuts a dry, glowing line through the water: follow one and fly, cross one and slide.', tint: ['#9ad8ff', '#1a1450'], built: true },
  { id: 'canopy', name: 'Canopy Swing', blurb: 'A temple city above the clouds, and it moves. Hit the plates to turn bridges and slide walls, and let go of the rope at the perfect moment.', tint: ['#f0b050', '#1c5a3a'], built: false },
  { id: 'crystal', name: 'Crystal Cavern', blurb: 'Down a sunlit sinkhole on wings, through halls of giant crystal, over a bridge of light, round a glowing geode and up the warm air.', tint: ['#b06aff', '#0c2a3a'], built: true },
  { id: 'meteor', name: 'Meteor Plateau', blurb: 'A violet night and a meteor shower. Every strike leaves a crater for the rest of the race: drive in to fly, clip the edge and you spin off line.', tint: ['#c070ff', '#1a0c2a'], built: false },
  { id: 'mirror', name: 'Shattered Mirror', blurb: 'A city of mirror broken into shards in a dawn sky. Bank across tilted shards, drop from one to the next, ride a standing mirror, and see yourself racing upside down in the lake below.', tint: ['#b8e8ff', '#5a6a9a'], built: true },
  { id: 'snakes', name: 'Snakes and Ladders', blurb: 'A board game the size of a city, floating in the clouds. Climb the ladders, ride the snakes down, dodge the hopping tokens, and watch for the tail that moves.', tint: ['#ffc83a', '#2a7a3a'], built: false },
  { id: 'bolt', name: 'Lightning Bolt', blurb: 'A storm seen from inside. The road is a bolt of light, and the storm keeps striking it: new forks flash open for a few seconds, the road breaks ahead, and a strike that hits you fires you forward.', tint: ['#b8c8ff', '#1a1040'], built: true },
  { id: 'gallery', name: 'The Gallery', blurb: 'Paintings inside paintings. Pick a painting to drive through, easy, moderate or hard; at the line the gallery turns out to be a painting itself. The last lap is the blank canvas of the pen, and the finish is its signature.', tint: ['#f0c860', '#1a1020'], built: true },
  { id: 'planet', name: 'Pocket Planet', blurb: 'A planet so small the world curves away under your wheels. Day and night spin past, and a bridge arches over the canyon for those who dare the short way.', tint: ['#7ae0a0', '#0a1430'], built: true },
  { id: 'horizon', name: 'Event Horizon', blurb: 'A ring of road round a black hole, over its blazing disc. The inner lanes are half the length, but time runs slow there.', tint: ['#ff8a3a', '#05050c'], built: true },
  { id: 'typewriter', name: 'Typewriter', blurb: 'Over an antique typewriter at night. The keys go down under you as it types, the carriage carries you across and snaps back at the bell, and the paper feeds you up to fly off the top of the page.', tint: ['#e8c070', '#1a1008'], built: true },
  { id: 'waterfall', name: 'Waterfall Ladder', blurb: 'Up a jungle gorge on wet ledges behind a chain of waterfalls, across the river at the top, then back down off the lip of every fall. The falls push you down, harder every lap.', tint: ['#5ad8c0', '#0c3a2a'], built: true },
  { id: 'lantern', name: 'Lantern River', blurb: 'A river at night covered in floating lanterns. Cross on a chain of rafts the current swings under you, through a gorge strung with lanterns, along the cliff top and back over the arched bridge.', tint: ['#ffa040', '#0a1430'], built: true },
  { id: 'sandcastle', name: 'Sandcastle', blurb: 'Round a giant sandcastle on a sunny beach: along the wall, up the spiral round the keep and down the corkscrew slide. The tide comes in every lap, and every wave melts a little more of the castle.', tint: ['#ffc860', '#1a7ab0'], built: true },
]

/** The original full journey through every biome. */
export const GRAND_TOUR: TrackInfo = {
  id: 'tour', name: 'Grand Tour', blurb: 'The full journey: sea, moon, volcano, snow, sky and city in one lap.', tint: ['#ff3b6b', '#25d9ff'], built: false,
}

export interface CupInfo { id: string; name: string; tagline: string; color: string; races: string[] }

export const CUPS: CupInfo[] = [
  { id: 'comet', name: 'Comet Cup', tagline: 'Places you know, pushed further. Learn to drift, cut and recover.', color: '#ff7a3a', races: ['bay', 'jungle', 'blossom', 'neon'] },
  { id: 'nova', name: 'Nova Cup', tagline: 'The road stops being a road: lava, ice and open air.', color: '#25d9ff', races: ['deep', 'volcano', 'bobsleigh', 'sky'] },
  { id: 'eclipse', name: 'Eclipse Cup', tagline: 'A dam that floods and a tower full of clockwork.', color: '#c05cff', races: ['dam', 'clock'] },
  { id: 'frontier', name: 'Frontier Cup', tagline: 'Wild country: a sandstorm and a beanstalk to the clouds.', color: '#5ad08a', races: ['desert', 'beanstalk'] },
  { id: 'supernova', name: 'Supernova Cup', tagline: 'A haunted house and a ghost fleet.', color: '#ffcf4a', races: ['manor', 'galleon'] },
  { id: 'wonder', name: 'Wonder Cup', tagline: 'A crystal cave and a lake that holds the sky.', color: '#7ae0ff', races: ['crystal', 'saltmirror'] },
  { id: 'dream', name: 'Dream Cup', tagline: 'A city of shattered mirror.', color: '#ff9ad8', races: ['mirror'] },
  { id: 'legend', name: 'Legend Cup', tagline: 'Into the paintings, round a planet you can see all of, along the edge of a black hole, and down a bolt of lightning.', color: '#f0c860', races: ['gallery', 'planet', 'horizon', 'bolt'] },
  // the newest races, until they're placed in the cups
  { id: 'new', name: 'New Races', tagline: 'Just built: a typewriter, a ladder of waterfalls, a river of lanterns and a sandcastle.', color: '#ffd27a', races: ['typewriter', 'waterfall', 'lantern', 'sandcastle'] },
  // tracks being finished: shown with their picture, not raceable yet
  { id: 'soon', name: 'Coming Soon', tagline: 'Still being built. Take a look: you can race it once it is ready.', color: '#8a8aa8', races: ['storm', 'solar', 'cranes', 'mars', 'canopy', 'meteor', 'snakes', 'tour'] },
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
  // (the coming-soon shelf is always there to look at; it can't be started)
  if (CUPS[index]?.id === 'soon') return true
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
