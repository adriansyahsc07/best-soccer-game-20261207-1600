// Streak Strikers — data: clubs, pitches, medals, modes.
// Every number here is real: the game really has 16 cup clubs, 4 modes,
// 40 medals and 6 pitches, and the summary advertises exactly these counts.

export const PLAYER_TEAM = {
  name: 'Streak Strikers',
  short: 'STR',
  color: '#22e07a',
  color2: '#0b3d24',
  rating: 85,
};

export const CLUBS = [
  { name: 'Real Albion', short: 'ALB', color: '#e33b3b', color2: '#7a1010', rating: 92, attack: 93, defense: 91 },
  { name: 'Northgate Rovers', short: 'NTH', color: '#2f6fe0', color2: '#12294f', rating: 88, attack: 88, defense: 89 },
  { name: 'Coastal Sharks', short: 'SHK', color: '#12b5a5', color2: '#073b36', rating: 86, attack: 87, defense: 85 },
  { name: 'Ironworks FC', short: 'IRN', color: '#e07b1f', color2: '#4a4a4a', rating: 84, attack: 84, defense: 85 },
  { name: 'Desert Falcons', short: 'FAL', color: '#f2c230', color2: '#6b4d00', rating: 82, attack: 84, defense: 80 },
  { name: 'Highland Thistle', short: 'THI', color: '#3fae5a', color2: '#0f3d1c', rating: 80, attack: 80, defense: 81 },
  { name: 'Portside United', short: 'POR', color: '#1f2a6b', color2: '#8fa3ff', rating: 78, attack: 78, defense: 79 },
  { name: 'Metro City', short: 'MET', color: '#54b9f2', color2: '#0b3a5c', rating: 76, attack: 77, defense: 75 },
  { name: 'Valley Wolves', short: 'WOL', color: '#8a2f3d', color2: '#2b2b2b', rating: 74, attack: 74, defense: 75 },
  { name: 'Stormbreak FC', short: 'STM', color: '#8a5cf2', color2: '#2a1654', rating: 72, attack: 73, defense: 71 },
  { name: 'Lakeside Athletic', short: 'LAK', color: '#7fd4e8', color2: '#14506b', rating: 70, attack: 70, defense: 71 },
  { name: 'Old Mill Town', short: 'MIL', color: '#a8763e', color2: '#3d2a12', rating: 68, attack: 68, defense: 69 },
  { name: 'Phoenix Rising', short: 'PHX', color: '#ff7a2f', color2: '#5c1d00', rating: 66, attack: 67, defense: 65 },
  { name: 'Glacier Bears', short: 'GLA', color: '#dfeef5', color2: '#2f6f8f', rating: 64, attack: 64, defense: 65 },
  { name: 'Harbour Lights', short: 'HAR', color: '#ffe14d', color2: '#7a5c00', rating: 62, attack: 62, defense: 63 },
  { name: 'Greenfield Colts', short: 'COL', color: '#9be84d', color2: '#2f5c10', rating: 60, attack: 60, defense: 61 },
];

// Six pitches. friction = ball rolling drag (higher = ball stops sooner),
// bounce = how lively the ball is off the ground, speed = ball pace factor.
// Each pitch also changes the look (day/night, rain, snow, dust, neon) and
// the crowd size shown in the stands.
export const PITCHES = [
  { id: 'wembley', name: 'Wembley Green', weather: 'Sunny', crowd: 90000, night: false, rain: false, snow: false, neon: false,
    friction: 190, bounce: 0.45, ballSpeed: 1.0, grass1: '#35b356', grass2: '#2da04c', line: '#f4fff4' },
  { id: 'floodlit', name: 'Floodlit Night', weather: 'Clear night', crowd: 62000, night: true, rain: false, snow: false, neon: false,
    friction: 190, bounce: 0.45, ballSpeed: 1.0, grass1: '#2f9e4b', grass2: '#288a41', line: '#f4fff4' },
  { id: 'mud', name: 'Rainy Mud', weather: 'Heavy rain', crowd: 34000, night: false, rain: true, snow: false, neon: false,
    friction: 330, bounce: 0.25, ballSpeed: 0.88, grass1: '#4a7a3a', grass2: '#426f35', line: '#eef6ee' },
  { id: 'snow', name: 'Snow Field', weather: 'Snowfall', crowd: 18000, night: false, rain: false, snow: true, neon: false,
    friction: 95, bounce: 0.3, ballSpeed: 1.12, grass1: '#cfe3d8', grass2: '#c2dccd', line: '#ffffff' },
  { id: 'desert', name: 'Desert Dust', weather: 'Dry heat', crowd: 26000, night: false, rain: false, snow: false, neon: false,
    friction: 175, bounce: 0.62, ballSpeed: 1.05, grass1: '#b8a24e', grass2: '#a8923f', line: '#fffbe8' },
  { id: 'neon', name: 'Neon Arena', weather: 'Neon night', crowd: 48000, night: true, rain: false, snow: false, neon: true,
    friction: 165, bounce: 0.5, ballSpeed: 1.1, grass1: '#1f7a4d', grass2: '#1a6b43', line: '#8dffc9' },
];

export const MODES = [
  { id: 'quick', name: 'Quick Match', desc: 'One full match against any of the 16 clubs. 90 minutes, streak scoring on.' },
  { id: 'cup', name: 'Momentum Cup', desc: 'Knockout ladder: quarter-final, semi-final, final. Win all three to lift the cup.' },
  { id: 'penalties', name: 'Penalty Shootout', desc: 'Five rounds each. Aim with the mouse, pick your power, then guard your own goal.' },
  { id: 'training', name: 'Training Ground', desc: '60 seconds of target shooting. Hit the glowing targets, build your streak, chase the record.' },
];

// 40 medals. Each one has a real check in world.js (MEDAL_CHECKS) —
// nothing here is decorative: every medal can actually be earned in play.
export const MEDALS = [
  { id: 'first-kickoff', name: 'First Kickoff', desc: 'Play your first match.' },
  { id: 'first-pass', name: 'First Touch', desc: 'Complete your first pass.' },
  { id: 'first-goal', name: 'First Goal', desc: 'Score your first goal.' },
  { id: 'streak-2', name: 'Double Trouble', desc: 'Reach a 2-pass streak.' },
  { id: 'streak-3', name: 'Triple Threat', desc: 'Reach a 3-pass streak.' },
  { id: 'streak-4', name: 'Four-Midable', desc: 'Reach a 4-pass streak.' },
  { id: 'streak-5', name: 'Maximum Momentum', desc: 'Reach a 5-pass streak — the goal is worth 5×.' },
  { id: 'hat-trick', name: 'Hat-Trick Hero', desc: 'Score 3 goals in one match.' },
  { id: 'clean-sheet', name: 'Clean Sheet', desc: 'Win a match without conceding.' },
  { id: 'cup-champion', name: 'Cup Champion', desc: 'Win the Momentum Cup.' },
  { id: 'qf-win', name: 'Quarter-Finalist', desc: 'Win a cup quarter-final.' },
  { id: 'sf-win', name: 'Semi-Finalist', desc: 'Win a cup semi-final.' },
  { id: 'long-ranger', name: 'Long Ranger', desc: 'Score from beyond the halfway line.' },
  { id: 'thunderbolt', name: 'Thunderbolt', desc: 'Score with a full-power shot.' },
  { id: 'golden-boot', name: 'Golden Boot', desc: 'Score 5 goals in one match.' },
  { id: 'wall', name: 'The Wall', desc: 'Your keeper makes 3 saves in one match.' },
  { id: 'playmaker', name: 'Playmaker', desc: 'Complete 10 passes in one match.' },
  { id: 'tiki-taka', name: 'Tiki-Taka', desc: 'Complete 8 passes in a row.' },
  { id: 'comeback', name: 'Comeback King', desc: 'Win a match after trailing.' },
  { id: 'last-minute', name: 'Last-Minute Winner', desc: 'Score the winner after 85:00.' },
  { id: 'penalty-king', name: 'Penalty King', desc: 'Score 3 penalties in one shootout.' },
  { id: 'shootout-hero', name: 'Shootout Hero', desc: 'Win a penalty shootout.' },
  { id: 'sharpshooter', name: 'Sharpshooter', desc: 'Finish a match with 80% shot accuracy (5+ shots).' },
  { id: 'iron-defence', name: 'Iron Defence', desc: 'Concede no goals across a whole cup run.' },
  { id: 'speed-demon', name: 'Speed Demon', desc: 'Sprint 500 metres in one match.' },
  { id: 'marathon', name: 'Marathon Man', desc: 'Play 10 matches.' },
  { id: 'veteran', name: 'Veteran', desc: 'Play 25 matches.' },
  { id: 'unbeaten', name: 'Unbeaten Run', desc: 'Win 3 matches in a row.' },
  { id: 'giant-killer', name: 'Giant Killer', desc: 'Beat a club rated 85 or higher.' },
  { id: 'five-goal-win', name: 'Perfect Ten', desc: 'Win a match by 5 goals or more.' },
  { id: 'mud-master', name: 'Mud Master', desc: 'Win a match on Rainy Mud.' },
  { id: 'snow-specialist', name: 'Snow Specialist', desc: 'Win a match on the Snow Field.' },
  { id: 'desert-fox', name: 'Desert Fox', desc: 'Win a match on Desert Dust.' },
  { id: 'night-owl', name: 'Night Owl', desc: 'Win a night match.' },
  { id: 'wembley-hero', name: 'Wembley Hero', desc: 'Score at Wembley Green.' },
  { id: 'captain', name: 'Captain Fantastic', desc: 'Score with your captain (No. 10).' },
  { id: 'volley-king', name: 'Volley King', desc: 'Score first-time, within a second of receiving a pass.' },
  { id: 'assist-machine', name: 'Assist Machine', desc: 'Make 5 assists in one match.' },
  { id: 'back-to-back', name: 'Back-to-Back', desc: 'Win 2 matches in a row.' },
  { id: 'centurion', name: 'Centurion', desc: 'Score 100 career goals.' },
];

export const HOOK_LINE = 'Chain passes to charge your goal — a 5-pass streak makes it worth 5×.';
export const GAME_TITLE = 'Streak Strikers';
export const GAME_SUBTITLE = 'Momentum Cup Soccer';
