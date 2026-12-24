// Emberfall Vale — the eight-quest story chain that pulls the traveller
// across all five biomes: talk, collect, defeat, deliver, reach, and at
// last face the Cinder Warden on its throne.

const QUESTS = [
  {
    id: 'first-ember', title: 'The First Ember', type: 'talk', npc: 'mara',
    objective: 'Speak with Elder Mara in Emberfall Village',
    marker: { x: 700, y: 3790, label: 'Elder Mara' },
    rewardXp: 40, rewardGold: 15,
    completeLines: [
      'Mara: "You smell of road already, child. Good. The valley is going cold."',
      'Mara: "Ember shards are scattered from here to the Cinder Throne. Gather them, and the road will remember you."',
      'Mara: "Start close to home. Five shards. Then we will talk about slimes."',
    ],
  },
  {
    id: 'shard-gathering', title: 'Shard Gathering', type: 'collect', item: 'shard', need: 5,
    objective: 'Collect ember shards around Emberfall Village',
    marker: { x: 820, y: 3980, label: 'Ember shards' },
    rewardXp: 55, rewardGold: 20,
    completeLines: ['The shards warm your satchel like a pocketful of coals.'],
  },
  {
    id: 'slime-trouble', title: 'Slime Trouble', type: 'defeat', enemy: 'slime', need: 4,
    objective: 'Defeat meadow slimes on the road north',
    marker: { x: 1150, y: 3520, label: 'Slime meadows' },
    rewardXp: 70, rewardGold: 30,
    completeLines: ['The meadow road is safe again. Mara presses a parcel into your hands.'],
  },
  {
    id: 'parcel-to-willowford', title: 'A Parcel for Willowford', type: 'talk', npc: 'bram',
    objective: 'Deliver Mara\'s ember parcel to Bram in Willowford',
    marker: { x: 1700, y: 3040, label: 'Bram of Willowford' },
    rewardXp: 85, rewardGold: 45,
    completeLines: [
      'Bram: "Ember parcels, eh? Mara still wraps them in three layers of cloth and one of worry."',
      'Bram: "Word from Pinewatch: wolves are hunting the road in packs. Ranger Sella could use a blade."',
      'Bram: "Take the north road, and mind the bridge toll — it is paid in courage."',
    ],
  },
  {
    id: 'wolf-road', title: 'The Wolf Road', type: 'defeat', enemy: 'wolf', need: 3,
    objective: 'Defeat wolves haunting Pinewood near Pinewatch Camp',
    marker: { x: 880, y: 1960, label: 'Wolf dens' },
    rewardXp: 110, rewardGold: 55,
    completeLines: ['The howling fades. Sella marks your map: east, to the Sunspire Desert.'],
  },
  {
    id: 'sun-crystals', title: 'Crystals of the Sunspire', type: 'collect', item: 'crystal', need: 3,
    objective: 'Gather sun crystals from the dunes around Sunspire Oasis',
    marker: { x: 3650, y: 2650, label: 'Sunspire Oasis' },
    rewardXp: 140, rewardGold: 80,
    completeLines: ['The crystals sing faintly in the heat. Noor points north, to the snow.'],
  },
  {
    id: 'gate-of-winter', title: 'The Gate of Winter', type: 'defeat', enemy: 'wraith', need: 2,
    objective: 'Banish ember wraiths at Frostpeak Gate',
    marker: { x: 3550, y: 650, label: 'Frostpeak Gate' },
    rewardXp: 180, rewardGold: 100,
    completeLines: ['The gate stands open. Beyond the snow, only the Ember Coast remains.'],
  },
  {
    id: 'cinder-warden', title: 'The Cinder Warden', type: 'boss', enemy: 'boss', need: 1,
    objective: 'Cross the Ember Coast and defeat the Cinder Warden',
    marker: { x: 4250, y: 4200, label: 'The Cinder Throne' },
    rewardXp: 320, rewardGold: 300,
    completeLines: ['The throne cracks. The valley exhales.'],
  },
];

function currentQuest(G) {
  return G.questIndex < QUESTS.length ? QUESTS[G.questIndex] : null;
}

function questObjectiveText(G) {
  const quest = currentQuest(G);
  if (!quest) return 'The valley is warm again. Free-roam: shards, vistas, chests.';
  let text = quest.objective;
  if (quest.need && quest.need > 1) text += '  (' + G.questProgress + '/' + quest.need + ')';
  return text;
}

function questMarkerPosition(G) {
  const quest = currentQuest(G);
  return quest ? quest.marker : null;
}

// Called by the rest of the game whenever something quest-shaped happens:
// talking, picking up, defeating. Returns true if the quest advanced.
function onQuestEvent(G, eventType, detail) {
  const quest = currentQuest(G);
  if (!quest) return false;
  let matched = false;
  if (quest.type === 'talk' && eventType === 'talk' && detail === quest.npc) matched = true;
  if (quest.type === 'collect' && eventType === 'collect' && detail === quest.item) matched = true;
  if (quest.type === 'defeat' && eventType === 'defeat' && detail === quest.enemy) matched = true;
  if (quest.type === 'boss' && eventType === 'defeat' && detail === 'boss') matched = true;
  if (!matched) return false;

  G.questProgress += 1;
  const needed = quest.need || 1;
  if (G.questProgress < needed) {
    toast(G, quest.title + ': ' + G.questProgress + '/' + needed);
    return false;
  }
  completeCurrentQuest(G);
  return true;
}

function completeCurrentQuest(G) {
  const quest = currentQuest(G);
  if (!quest) return;
  G.player.gold += quest.rewardGold;
  G.player.potions += 1;
  sfxQuestComplete();
  spawnParticles(G, G.player.x, G.player.y - 30, 36, '#ffd97a', 180, 1.1, 4, -100);
  banner(G, 'Quest complete: ' + quest.title,
         '+' + quest.rewardXp + ' XP   +' + quest.rewardGold + ' gold   +1 potion');
  gainExperience(G, quest.rewardXp);
  G.questIndex += 1;
  G.questProgress = 0;
  const next = currentQuest(G);
  if (next) {
    setTimeout(() => toast(G, 'New quest: ' + next.title + ' — ' + next.objective), 2600);
  } else {
    G.won = true;
    setTimeout(() => { if (G.mode === 'play') G.mode = 'win'; }, 1800);
  }
  saveGame(G);
}
