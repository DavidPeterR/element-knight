# Element Knight — 8-Bit Game Design Bible

Dec 4, 2026 · @David

## 1. Director's read

**Verdict: greenlight, with changes.** The idea is a good game. As written, though, it is a large studio game with an 8-bit coat of paint. Keep its heart: element counters, the parry, Barnaby and the boss exams. Cut the volume, and fix the eight problems below before anyone draws a sprite.

**What is strong (keep all of it)**

- **Element counters are a puzzle inside the fight.** "See the colour, pick the counter" is easy for a child to read, and it stays interesting as more elements arrive.
- **The parry is the hero move.** It rewards skill over grinding, the same reason *Hollow Knight* and *Sekiro* feel fair.
- **Barnaby has a personality.** A funny merchant gives the world a heart and makes the shop a place, not a menu.
- **Bosses work as exams.** The Treant teaches one idea, Malakor tests all of them. That is how good bosses are built.
- **The world escalates clearly**, from a sunny meadow to a storm citadel.

**What breaks (fix before building)**

| # | Problem | Where (original doc) | Fix |
| --- | --- | --- | --- |
| 1 | The Level 1 boss contradicts the element table. The Treant is Earth and the brief says use Fire, but the table says Metal beats Earth. | §6 vs §4 | Keep the Treant as Earth. The hero starts with Metal, so his **Iron Broadsword** is the counter. A metal blade cuts wood, which every child already understands. |
| 2 | The Water row breaks the cycle. Water is listed as weak against Earth, but Earth is not strong against Water. | §4 table | Water becomes weak against **Air**, the element that beats it (section 4). |
| 3 | The Level 3 hint says to hit Metal enemies with Earth. Per the table, Earth does 0.5x to Metal. | §6 Magma Vaults | Fire beats Metal. Level 3 becomes a swap drill: Water for fire spirits, Fire for metal golems. |
| 4 | Malakor Phase 1 repeats the error, with Earth against his Metal blade. | §6 Final boss | Water against his Fire form, Fire against his Metal form. |
| 5 | Element-locked shop weapons (Blazing Scimitar = Fire) clash with the hero's power to use any element on any weapon. A Fire sword is pointless if every sword can be Fire. | §3 vs §5 | The element is an **infusion**, never part of the weapon. The shop sells weapon tiers, element upgrades and charms (section 6). |
| 6 | Controls collide. E is both element swap and Interact. The D-pad is both Move and weapon swap. | §7 | A cleaned control map (section 8). |
| 7 | The scope is too big. Three weapon classes × 3 tiers × 5 elements = 45 weapon states, plus 5 biomes and a 3-phase final boss, in 8 months. | Whole doc | Build one complete biome first, then grow (section 10). |
| 8 | It is not really 8-bit. Particle effects, lingering pools, ricochets and percentage buffs describe a modern engine. | §3, §8 | Hard 8-bit limits (section 3). On an 8-bit screen, effects are flashing tiles and palette swaps. |

**Who the game is for.** One player: the 7-year-old who imagined it. The original draft targets *Hollow Knight* fans, and that audience is dropped. There is one difficulty, tuned for him, with no hard mode and no adult version. Every number in this bible is set for a 7-year-old's hands and reading level.

**Working title.** "Element Knight" is a placeholder. Naming the hero and the game is the creator's job.

## 2. Vision, pillars and audience

**One-line pitch:** a tiny knight who can use all five elements fights single-element monsters. The hero reads their colour, picks the counter, and parries everything else.

**Three design pillars.** Every feature must serve at least one of these. If it serves none, cut it.

1. **Read the colour, pick the counter.** Each enemy shows its element through colour and shape. Switching to the right element should feel like solving a riddle mid-fight.
2. **The shield is your best friend.** Defence is as exciting as attack. A perfect parry is the most satisfying sound in the game.
3. **Tiny, tight, fair.** Small screen, few buttons, short levels. Every death is the player's mistake, never the game's.

**Core loop (kept from the original, tightened):** fight and explore → collect gold and element shards → visit Barnaby at camp → upgrade → win the level's element from its guardian → beat the boss with it → the next biome opens.

The one structural change is how elements are earned. **The hero earns them one at a time.** He starts with Metal, and a guardian in the middle of each level holds the next one. The original lets the player swap between all five from minute one. That overloads a new player and makes the early fights trivial. Earning them one by one teaches each properly (the "one new idea per level" rule *Zelda* and *Mega Man* use).

**Audience and difficulty**

There is one difficulty, built for a 7-year-old. There is no hard mode and no adult mode. In practice that means:

- A wide parry window, generous health, and nothing lost on death.
- A hint arrow that points at the right element until he has beaten three enemies of that kind.
- Icons before words. Any text is short enough for an early reader, or for a parent to read aloud.
- Touch controls with big buttons, for a tablet or phone held in two hands.

**Session length:** a level takes 10 to 15 minutes, with a checkpoint every 2 to 3 minutes. Short sessions suit a 7-year-old's attention and a school night.

**Decisions locked in this revision**

- **Side-scroller only.** The original kept a top-down option open. Building both views doubles the art and the code.
- **Separate levels on a world map,** not one connected Metroidvania world. A connected world needs a map system and far more level design.
- **Length:** 2 to 3 hours for a first playthrough.
- **Tone:** no blood. Beaten enemies puff into smoke and drop coins.

**The hero is a boy or a girl, and the player can switch at any time** from the pause menu. Both share one body and one set of animations. Only the head and the colours differ, so the second hero costs about 10 extra frames of art, not a second character.

**Android phones and tablets only, played by touch.** There is no desktop version. The game is delivered as an installable web app (PWA), an Android app, or both, from the same project (section 9).

## 3. The 8-bit spec: hard limits

**Rule: it looks and sounds 8-bit, but plays like a modern game.** We copy the NES's art and sound limits because they force clear, readable design. We do not copy its flicker, slowdown or lack of saves. Treat this table as law. Any feature that breaks it needs a good reason.

| Area | The limit | Why |
| --- | --- | --- |
| Screen | 180 pixels tall, landscape only, scaled by whole numbers. The width grows to fill the device: about 240 pixels on a 4:3 tablet, up to 400 on a long phone | Crisp pixels on every Android screen shape, with no black bars. Rooms are designed so the narrowest view shows everything the player needs |
| Tiles | 16 × 16 pixel world tiles | One grid for art, collisions and level design |
| Palette | One master palette of about 32 colours. Each sprite uses at most 3 colours plus transparent | The classic NES rule. Few colours force strong silhouettes |
| Sprite sizes | Hero 16 × 24. Small enemies 16 × 16. Large enemies 32 × 32. Bosses 64 × 64 or bigger, built from tiles | Small sprites are fast to draw and easy to read |
| Animation | 2 to 4 frames per action. Art animates at 8 to 12 frames per second. Game logic runs at a fixed 60 | Fewer frames means far less art to make, and controls stay sharp |
| On-screen objects | At most 24 moving things (enemies, shots, pickups), of which at most 8 are projectiles | Keeps fights readable and the game light on any machine |
| Sound | 4 channels: 2 pulse waves (melody and harmony), 1 triangle (bass), 1 noise (drums and hits). Sound effects borrow a channel briefly | The real NES sound model. Small files and a real chiptune sound |
| Effects | No particle systems and no real-time lighting. Hits are white flashes, explosions are 3 to 4 frames of tiles, screen shake is at most 2 pixels | 8-bit "juice" is palette flashes and freeze frames, not particles |
| Text | 8 × 8 pixel bitmap font. Icons before words wherever possible | Easy for young readers, and saves translation work later |
| Performance target | A steady 60 fps on a budget Android phone or tablet about 5 years old. All art and audio together under 25 MB | Runs on hand-me-down devices, loads quickly as a web app, and is gentle on the battery |

**What we translate from the original doc**

- "Particle effects" for elements → a 2-frame colour cycle on the enemy's outline, plus one small icon above its head.
- "Lingering elemental pools" → a single animated hazard tile.
- "Ricochet between targets" → cut. It needs extra code for little gain at this scale.
- "Movement and attack speed +30%" → "faster". Players never see percentages, so keep them in the data files, not the design talk.

## 4. The five elements, fixed

**The fix: one clean loop.** Water beats Fire, Fire beats Metal, Metal beats Earth, Earth beats Air, and Air beats Water. Every element beats exactly one other and loses to exactly one other. The original table already followed this loop in four of its five rows. Only the Water row was wrong.

Element loop: Water > Fire > Metal > Earth > Air > Water (each beats the next; double damage along the arrow, half against it).

Follow the arrows: Water puts out Fire, Fire melts Metal, Metal cuts Earth, Earth grounds Air, and Air scatters Water.

| Element | Hits for double damage | Hits for half damage | Status it causes | Colour and icon |
| --- | --- | --- | --- | --- |
| Water | Fire | Air, Water | **Chill:** the enemy moves and attacks slower for 3 seconds | Blue, a droplet |
| Fire | Metal | Water, Fire | **Burn:** 3 small damage ticks over 3 seconds | Red-orange, a flame |
| Metal | Earth | Fire, Metal | **Pierce:** breaks an enemy shield in one hit | Silver-grey, an anvil |
| Earth | Air | Metal, Earth | **Crack:** the enemy's next hit taken does extra damage | Brown-green, a rock |
| Air | Water | Earth, Air | **Gust:** pushes the enemy back and gives the hero a short speed boost | White-cyan, a swirl |

All other pairings do normal damage. An enemy hit with its own element takes half damage, so a fire imp shrugs off fire.

**Damage rule (kept tiny on purpose):** damage = weapon power × element multiplier (2, 1 or ½), × 2 again for a riposte after a parry. Enemy health stays in small whole numbers, from 3 to 40, with bosses higher. Players feel numbers like these. They never need to read them.

**Elements are for attacking only.** The hero's active element never changes the damage he takes. That is one rule fewer for a new player to hold.

**Colour is never the only signal.** In some populations up to 1 in 12 boys has some colour blindness, so every element also has an icon over the enemy's head and its own hit sound. The same five icons appear on the element wheel, the shop and the pause screen.

### The world follows the loop

The hero starts with **Metal** only. The first half of each level is fought with what he already has. A guardian at the midpoint then hands over the level's own element, the way *Mega Man* hands over boss powers. The second half adds enemies that the new element beats, so the player has to swap. The levels are reordered so the loop *is* the map:

| Level | Biome | First half: enemy element (counter) | Won at the midpoint | Second half adds (counter) |
| --- | --- | --- | --- | --- |
| 1 | Whispering Meadows | Earth (Metal) | Earth | Air (Earth) |
| 2 | Skyward Citadel | Air (Earth) | Air | Water (Air) |
| 3 | Sunken Trench | Water (Air) | Water | Fire (Water) |
| 4 | Magma Vaults | Fire (Water) | Fire | Metal (Fire) |
| 5 | Dread Sanctum | Metal (Fire) | Nothing: the hero has all five | Two-element knights (two counters) |

The first draft of this bible gave each element after the boss. That left Level 1 with one element and nothing to swap, so the vertical slice could not test the game's main idea. Moving the hand-over to the midpoint fixes that.

**The Spirit/Aether element** from the original becomes Malakor's alone, as his final-phase power. It is never a player element. That keeps the rules to five.

### Elements also open doors

Each new element unlocks paths, so earlier levels hide secrets worth a revisit. This is the *Zelda* item trick, and it doubles the content without new levels.

| Element | Opens in the world |
| --- | --- |
| Metal | Chops through bramble walls |
| Earth | Ground slam smashes cracked floors. Raises stone pillars to stand on |
| Air | Updraft jump reaches high ledges. Spins wind fans to move platforms |
| Water | Puts out fire walls. Fills basins so floating platforms rise |
| Fire | Lights torches in dark rooms. Melts iron gates |

## 5. Combat, shield and game feel

**Keep the parry and the dodge. Make the shield simpler to read, and lock every timing to frames.** At a fixed 60 frames per second, one frame is about 17 milliseconds. Every timing below is in frames, so the design can be tuned without guessing.

**Hero moves:** run, jump (hold for higher), attack (3-hit combo), shield (hold to block, tap on time to parry), dodge-roll, swap element, swap weapon, and Overdrive.

### Frame data

| Action | Value | Note |
| --- | --- | --- |
| Sword swing | 3 frames wind-up, 4 active, 8 recovery | Fast start, per the original's 2 to 4 frame rule |
| Parry window | 16 frames (about 0.27 s) | Wider than the original's 10 to 14, for a 7-year-old's reactions. Widen it again if Gate 2 says so |
| Riposte chance after a parry | 75 frames (1.25 s) | The enemy is stunned and glows. The next hit does double damage |
| Dodge-roll | 20 frames long, 12 of them invincible | The original had 8 |
| Guard broken | 60 frames (1 s) | Cut from 2.5 s, which feels like a punishment, not a lesson |
| Invincible after being hit | 90 frames, sprite blinks | Stops one mistake causing three hits |
| Hit-stop (freeze frames) | 3 on a normal hit, 6 on a parry, 12 on a boss kill | The cheapest way to make hits feel heavy |

**How the parry reads the button.** The first 16 frames of any shield press are the parry window. Keep holding and it becomes a normal block. A second press within 30 frames opens no new window, so mashing the button never works.

### Elemental Counter: the signature move (new)

The first draft kept the two core systems apart: elements were for attacking and the parry was for defending. They now connect. **A parry made while the hero holds the element that beats the attacker** stuns for twice as long and applies that element's status at once. It rewards reading the colour *and* timing the shield, which is the whole game in one move.

### Shield stamina as pips

The stamina bar becomes **5 pips**, which suit an 8-bit HUD and a young reader. A blocked hit costs 1 pip (2 for heavy attacks). A dodge costs 1 pip. A parry costs nothing, which is the reward for timing. Pips refill one every half second when the hero is not blocking. Shield upgrades add pips or make blocks cheaper.

### Starting numbers (to tune in playtests)

The first draft gave timings but no health or damage values, so nothing could be balanced. These are the starting point.

| Thing | Value |
| --- | --- |
| Hero health | 5 hearts. Bosses 1 to 4 each drop one more. Four hidden heart pieces make the 10th |
| Enemy touch or light attack | Costs 1 heart |
| Heavy attack or boss attack | Costs 2 hearts |
| Sword hit | 2 damage (tier 2: 3, tier 3: 4) |
| Arrow | 1 damage |
| Staff bolt | 2 damage, slow to fire |
| Small enemy | 4 health: 1 sword hit with the counter, 2 with a neutral element, 4 with the wrong one |
| Large enemy | 12 health |
| Mid-level guardian | 40 health |
| Boss | 60 to 150 health. Target fight length: 60 to 120 seconds |

### Game-feel standards (must-haves)

These invisible helpers are why great platformers feel fair. Players never notice them. They notice when they are missing.

- **Coyote time:** the hero can still jump for 6 frames after running off a ledge.
- **Jump buffer:** a jump pressed up to 6 frames before landing still happens on landing.
- **Variable jump:** letting go of jump early gives a short hop.
- **Attack buffer:** an attack pressed during recovery comes out as soon as it can, up to 8 frames early.
- **Corner nudge:** if the hero's head clips a ceiling corner by 4 pixels or less, slide him around it.
- **Fair hitboxes:** the hero's hurtbox is smaller than his sprite. Enemy attack hitboxes match what is drawn.

### Telegraph rule for enemies

Every enemy attack winds up for at least 20 frames (bosses at least 30), and the enemy flashes white on the last frame before it becomes dangerous. Unblockable attacks flash **red** and have their own warning sound, so "block or dodge?" is always readable. This one rule does most of the work of making the game fair.

### Elemental Overdrive (the hero's ultimate)

Kept, translated to 8-bit. It fills a little on each hit and a lot on each parry, roughly 5 parries or 20 hits. When fired, the hero's palette cycles through all five element colours for 8 seconds. He takes half damage, moves faster, and every hit counts as the best element against any target. It is the reward for playing well, not a panic button.

Overdrive unlocks when the Treant falls, so Level 1 stays simple. Against Malakor's Aether form, which has no weakness, Overdrive hits do double damage.

### Death and checkpoints

Checkpoints are banners every 2 to 3 minutes of play, plus one at every boss door, with the walk back to the boss under 15 seconds. Nothing is lost on death. The hero keeps all gold and restarts at the last banner.

## 6. Weapons, Barnaby's shop and the economy

**Weapons are shapes and elements are paint.** Any weapon can carry any element the hero owns. So weapons differ by *how* they hit, and each new tier adds a visible new move, never just a bigger number. The creator's weapon names are kept.

| Class | Its job | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- | --- |
| Sword (melee) | Highest damage. The only weapon that can riposte after a parry | **Iron Broadsword:** 3-hit combo (the starting weapon) | **Runed Falchion:** adds a charged spin slash | **Sun-Forged Claymore:** adds a ground slam whose shockwave carries the element |
| Bow (ranged) | Safe from far away. Hits flying enemies | **Hunter's Shortbow:** one arrow, up to 3 on screen. Found in Level 2, never sold | **Composite Gale-Bow:** 2-arrow spread | **Void-Seeker Longbow:** a charged shot that passes through enemies |
| Staff (magic) | Lobs over shields and around corners. Hits enemies above and below | **Apprentice Oak Wand:** a short arcing bolt | **Prismatic Scepter:** a lobbed orb that leaves one hazard tile | **Archmage Staff of Aether:** a 3-way bolt |

**Cut from the original:** ricochet arrows and chain detonations (too much code for 8-bit), and the Gale-Force Daggers (folded into the Gale-Bow). If time gets short, the staff class moves to a post-launch update. A sword and a bow are enough for a complete game.

**The bow is found, not bought.** The first draft sold the bow in the shop, but Level 2's flying enemies and Malakor's second phase call for a ranged weapon. A player who skipped it could get stuck. So the Hunter's Shortbow sits in a chest on the main path of Level 2, the way *Zelda* places its required items.

### Barnaby's shop

Barnaby keeps his caravan, his jokes and his lore. Two additions make him matter more:

- **His stock grows at each camp,** so every new region has something to want.
- **Barnaby's Gossip:** for 20 gold he hints at the next boss's weakness. This is a hint system that lives inside the story, which suits a young player far better than a menu.

The original's element-locked items are turned into **charms**. The hero can wear 2 at a time, which gives a small *Hollow Knight*-style build choice.

| Item | Type | Price (gold) | Effect | From the original |
| --- | --- | --- | --- | --- |
| Flask of Clear Mists | Potion | 50 | Restores 3 hearts. Carry up to 3 | Kept |
| Aetherial Whetstone | Potion | 120 | Element statuses build twice as fast for 60 seconds | Kept |
| Composite Gale-Bow | Weapon | 400 | Bow tier 2 | New price |
| Ember Edge | Charm | 250 | The 3rd combo hit always causes the current element's status | Was the Blazing Scimitar |
| Tide-Crest Buckler | Shield | 300 | Parry window 3 frames wider. Parries splash Chill | Kept |
| Iron-Clad Ward | Shield | 350 | +1 stamina pip | Kept (was +25% stamina) |
| Runed Falchion | Weapon | 400 | Sword tier 2 | New price |
| Tectonic Great-Axe | Weapon | 450 | A slow, heavy sword alternative that always staggers | Kept as a side choice |

### Economy rules

| Source | Gold |
| --- | --- |
| Common enemy | 5 to 15 |
| Chest or breakable urn | 25 to 100 |
| Mid-level guardian | 100 to 200 |
| Boss | 250 (Level 1) rising to 1,000 (Level 4) |

- **Budget: two upgrades per level, plus potions.** A full Level 1 run pays out about 750 gold (about 25 enemies, 4 chests, the 100-gold guardian and the 250-gold boss). That buys two of the three early upgrades (Ember Edge, Tide-Crest Buckler, Iron-Clad Ward) and a couple of potions, never all three. That is the first real choice.
- **No grinding.** All the gold in the game should cover about 1.25 times the cost of the items needed to finish. A player who explores can buy almost everything. A player who rushes can still win.
- **Two currencies only:** gold and **heart pieces** (4 make a new heart, found in secrets). The original's "rare crafting reagents" are cut because there is no crafting system to spend them on. Element shards become small Overdrive refills, not money.

## 7. World, levels and bosses

**Every level follows teach, test, twist, exam.** Introduce the new idea where it cannot hurt you. Test it in a simple room. Twist it by combining it with an old idea. Then the boss examines it. *Super Mario* and *Mega Man* levels are built this way, and it is the most reliable level-design rule there is.

**Level size:** 4 to 6 rooms of about 3 to 5 screens each, 2 to 3 checkpoints, 1 Barnaby camp at the entrance, and 2 to 3 secrets (heart pieces, gold) that need a later element to reach.

### The five levels (reordered to follow the element loop)

| Level | Biome and mood | First half | Midpoint guardian (gives) | Second half adds | Boss and the lesson |
| --- | --- | --- | --- | --- | --- |
| 1 | **Whispering Meadows.** Sunlit hills, mossy ruins | Mud Boulders, Bramble Imps (Earth). Teaches move, attack, block, parry | Stone Sentinel (Earth) | Puff Wisps (Air). The first element swap | **Bramble-Claw Treant (Earth, easy).** Slow sweeps to block, ground spikes to dodge. Metal hurts him. Earth clears the Air wisps he calls |
| 2 | **Skyward Citadel.** Floating marble, updrafts | Wind Sprites, storm hawks (Air). The bow chest. Wind platforms | Gale Warden (Air) | Rain Sprites (Water) | **Tempest Griffin (Air).** Swoops, then lands to rest, which is the moment to punish. Earth hurts him |
| 3 | **Sunken Trench.** Flooded ancient ruins | Sea Stalkers, Tide Crabs (Water). Parrying shots back. Rising water | Tide Keeper (Water) | Steam Imps (Fire) | **Leviathan Eel (Water).** Spits water bolts to parry back. Air hurts it |
| 4 | **Magma Vaults.** Scorching caverns, lava | Ember Wasps, fire spirits (Fire). Floors that change | Cinder Golem (Fire) | Metal-clad juggernauts (Metal) | **Molten Forgemaster (Fire).** Floods the floor with lava in waves. Water hurts him |
| 5 | **Dread Sanctum.** Gothic storm citadel | Metal knights that block and dodge | None | Two-element knights | **Arch-Inquisitor Malakor (the hardest fight).** Three phases, below |

The creator's biomes, moods and enemy ideas are all here. Only the order and the counters changed, so they agree with the element table. Level 1 teaches Metal first, then tests the first swap in its second half, so the vertical slice proves the game's main idea. The names of the guardians, the added enemies and the Level 2 to 4 bosses are placeholders for the creator to rename.

### World map

The five biomes sit on one map screen, like *Super Mario Bros. 3*. Finished levels can be replayed from it to reach secrets with new elements. Barnaby's camp stands at each level's entrance.

### Enemy grammar: five bodies, five colours

The first draft listed enemies by name only, with no plan for how to afford them. The 8-bit answer is the palette swap. Draw five enemy bodies, then recolour each for the elements it needs. Five bodies give up to 25 enemies for the art cost of five.

| Body | Behaviour | What it teaches |
| --- | --- | --- |
| Walker | Patrols and turns at ledges | Basic attacks |
| Hopper | Jumps at the hero on a rhythm | Timing and the dodge |
| Flyer | Swoops in an arc | The bow |
| Shooter | Stands back and fires a slow shot | Parrying shots back |
| Guard | Holds a shield and strikes after blocking | Parry then riposte, and Metal's Pierce |

Each element adds one small twist to a body. A Fire walker leaves a flame tile behind. An Air hopper jumps further.

**Two-element knights (Level 5).** A knight carries a shield of one element and a body of another, each with its own icon. Break the shield with its counter, then hit the body with its counter. That is the whole "two-step combo" from the original.

### Final boss: Arch-Inquisitor Malakor

The original three phases are kept, with their counters corrected.

1. **The Shifting Blade.** Malakor switches between a Fire blade and a Metal blade, signalled by a colour flash. Answer Fire with Water and Metal with Fire, and parry his combos.
2. **The Elemental Storm.** He flies up and the arena alternates Air storms and Water storms, each with small adds. Reflect his projectiles with parries or shoot him with the bow. Either one brings him down, so the phase has two ways to win. Earth beats the Air form, Air beats the Water form.
3. **Aether Overload.** He uses Aether, which has no weakness, so element choice stops mattering and pure skill takes over: red-flash unblockable beams to dodge, orbs to parry, teleport slashes to read. Overdrive is the planned finisher, because it alone does double damage to Aether.

**Boss best practices (apply to every boss)**

- 3 to 5 attacks per phase, each with its own wind-up pose and sound.
- A visible health bar. Phase changes happen at fixed points (two-thirds, one-third) with a short pause and a roar, so the player gets a breath.
- A guaranteed opening after every attack chain. A boss that never stops attacking is not hard, it is unfair.
- A boss that proves too hard in playtests gets less health and slower attacks, never fewer attacks. The lesson stays the same.

**Malakor has a checkpoint between phases.** A 7-year-old should not have to replay two phases to retry the third.

## 8. Controls, HUD and accessibility

**The whole game is played with six touch buttons and three tappable icons.** A touchscreen has no buttons to feel, so the keyboard and gamepad map from the earlier revision is gone. Every action below is a big on-screen button or a tap on the HUD. Nothing needs two fingers on one hand, a swipe or a double-tap, because a 7-year-old cannot do those reliably in a fight.

| Action | Touch control | Where on screen |
| --- | --- | --- |
| Move left and right | Two large arrow buttons | Bottom left, under the left thumb |
| Jump (hold for higher) | Jump button, the largest | Bottom right |
| Attack (hold to charge) | Attack button | Bottom right, beside Jump |
| Shield: hold to block, tap on time to parry | Shield button | Bottom right, above Attack |
| Dodge | Dodge button, the smallest | Bottom right, above Jump |
| Talk, shop, enter a door | The Attack button changes to a speech or door icon when the hero stands near one | Same place as Attack |
| Change element | Tap the element badge. The game slows and five big icons appear. Tap one | Above the right-hand buttons |
| Change weapon | Tap the weapon badge to cycle | Beside the element badge |
| Elemental Overdrive | Tap the Overdrive crest when it glows | Top left, by the hearts |
| Ground slam | Attack while in the air (Earth element or the tier 3 sword) |  |
| Pause | Pause icon | Top right corner |

**Cut for touch:** drop-through platforms, look-up, and the Down button. Each needed an input a touchscreen does not give cleanly.

- **Big, forgiving buttons.** Each main button is about a fifth of the screen height. Its touch area is larger than its picture, so a near miss still counts. Android's own guideline of 48 dp is a floor for menus, not for action buttons.
- **Sliding works.** A thumb that slides from the left arrow to the right arrow changes direction without lifting.
- **Vibration replaces feel.** A short buzz on every parry and every hit taken tells the thumbs what the eyes might miss.
- **Bow aim assist.** Arrows fly straight, and bend slightly toward the nearest flying enemy. Aiming by touch is too fine a task.
- **Changing element slows the game to quarter speed** until an icon is tapped. That gives a young player time to think.
- **Left-handed layout** is one switch in the pause menu. Button size has three settings.

**Buttons arrive one at a time.** Level 1 opens with only the arrows, Jump and Attack on screen. The Shield button appears in the second room, the Dodge button in the third, and the element badge at the midpoint. The weapon badge and Overdrive crest appear in Level 2. A button that is not yet taught is not drawn.

### HUD (kept clear of the thumbs)

The HUD takes up under 10% of the screen. Everything is an icon or a pip, so a player who cannot read yet can still follow it.

| Place | Shows |
| --- | --- |
| Top left | Hearts (5 to start, up to 10). Under them, 5 shield stamina pips. Beside them, the Overdrive crest, which doubles as its button |
| Top right | Coin icon and gold count, then the pause icon |
| Top centre (boss fights only) | The boss's name and health bar, with marks at the phase points |
| Bottom corners | Touch buttons only. No information sits here, because thumbs cover it |

All HUD items stay inside the device's safe area, away from camera cut-outs and rounded corners.

The original's red-green health bar becomes hearts, which suit 8-bit art and avoid the red-green pair that colour-blind players cannot tell apart.

### Accessibility and assist options

- **Helpers can be switched on or off at any time**, from the pause menu, with no penalty or shame message.
- **The helpers:** a wider parry window, slower game speed (70% or 85%), extra hearts, and auto-attack, where the hero swings automatically when an enemy is in reach.
- **Fewer flashes:** turns off the white hit flashes and screen shake. Many games now ship this as a photosensitivity safety option.
- **Element icons always show,** so colour is never the only signal.
- **Short text:** Barnaby's lines are at most 2 lines of 8 × 8 text, and the player advances them with a button, never on a timer.

## 9. Engine, tools and architecture

**Engine: Godot 4, written in GDScript.** It is still the right choice, now for a new reason: one Godot project exports both an Android app and a web build that installs as a PWA. Use the **Compatibility renderer**, the only one Godot 4 supports on the web and the right one for older phones. Stay with GDScript, because Godot 4 projects written in C# cannot be exported to the web. Source: [Godot's web export documentation](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html).

**Pixel-perfect setup (do this on day one)**

- Base viewport 320 × 180, stretch mode *viewport*, aspect *expand*, scale mode *integer*. Lock the orientation to landscape.
- Default texture filter set to *Nearest*, and 2D transforms snapped to whole pixels. This stops blurry or wobbling sprites.
- Physics at 60 ticks per second. Count every timer in ticks, not seconds, so the frame data in section 5 means exactly what it says.
- Move characters with your own movement code on a character body, not with the physics engine. Platformers that use real physics feel floaty and are hard to tune.

### PWA or Android app?

**Export both from day one, and let Gate 2 decide which one he plays.** The design is the same either way. Godot's own documentation says native Android exports perform better than the web export "by a significant margin", and this is a game about timing.

|  | PWA (installable web app) | Android app (APK file) |
| --- | --- | --- |
| Getting it on the device | Open a link, then "Add to Home screen" | Copy the file over and allow the install, or send it from Godot by USB cable |
| Updating | Reload the page. Ideal for the weekly studio session | Reinstall each new build |
| Speed and timing | Slower, since it runs inside the browser | Best. This matters most for the parry |
| Save files | Kept in browser storage, and lost if the site's data is cleared | Kept in the app's own storage |
| Hosting and cost | Needs a free HTTPS host. Godot's default single-threaded export runs on simple hosts | No hosting. Free unless you publish on Google Play |

My recommendation: use the PWA for weekly builds, because updating is a reload. If the parry feels late on his tablet in the browser, move him to the APK. Keep the PWA for sharing with relatives.

### Mobile must-dos

- **Test on his real tablet from week 2.** Thumbs on glass feel nothing like a keyboard.
- **Pause and save whenever the app loses focus:** a phone call, the home button, the screen switching off. Android can close a background app at any time.
- **The first screen is "Tap to start".** Browsers block sound until the first touch.
- **Keep hidden keyboard controls** for testing on the PC. A Bluetooth controller will then also work, at no extra cost.
- **Use short sound effects in Godot's low-latency sample mode** on the web build, so the parry sound lands with the tap.

**Toolkit (all free or cheap)**

| Job | Tool |
| --- | --- |
| Pixel art and animation | Aseprite (paid), or the free Pixelorama or LibreSprite |
| Level building | Godot's built-in tilemaps, to keep the tool count down |
| Music | FamiStudio, a free tracker that writes for the real NES sound channels |
| Sound effects | sfxr-style generators such as jsfxr or ChipTone |
| Version control | Git, with a private GitHub repository from the first day |

### Architecture: data first

- **One element table, one place.** The 5 × 5 damage table lives in a single data file that every attack reads. Add one automated test that checks every element beats exactly one other and loses to exactly one other. The original table's Water error could never ship.
- **Numbers live in data files, not code.** Enemies, weapons, shop items and prices are Godot resource files. Anyone, including the young creator, can tune a boss's health without touching code.
- **State machines for everything that moves.** The hero: idle, run, jump, fall, attack, block, parry, dodge, hurt, guard-broken. Enemies: patrol, notice, wind-up, attack, recover, stunned. A boss is a state machine of phases, each holding its own attack patterns.
- **One damage path.** Every hit is a single message carrying its amount, element, source and whether it can be parried. It passes through one function. Parry, block, element maths and the helpers all live there, so a bug has only one place to hide.
- **Small saves.** One tiny file per save slot (3 slots) records elements, weapons, upgrades, gold, heart pieces, secrets found and the last checkpoint. The game autosaves at every checkpoint and camp.
- **Debug tools from week one:** show hitboxes, invincibility, give any element, jump to any boss, and step one frame at a time. They pay for themselves within days.

**Release:** a PWA link and an Android APK for the family's own devices. No store listing is needed.

## 10. Scope, roadmap and building it together

**Build one finished level first.** The original 8-month plan assumes a full-time team. A *vertical slice* (Level 1 complete, with art, sound, boss and shop) proves the game is fun before the expensive content is built. Every professional studio does this, because it is cheaper to find out early.

Roadmap: 1 Paper prototype -> Gate 1 -> 2 Feel prototype (grey boxes, touch, real tablet) -> Gate 2 -> 3 Vertical slice (Level 1 complete) -> Gate 3 -> 4 Content (Levels 2 to 5) -> Gate 4 -> 5 Polish and ship.

Each gate is a playtest, not a date. If a gate fails, the phase is fixed before the next one starts. The ranges are rough estimates and add up to about 11 to 18 months part-time. The first draft said 4 to 8 months for the content phase, which was too hopeful once the art was counted (section 12). A full-time team of 2 or 3 could get close to the original 8 months.

**Start with free placeholder art.** Art is the slowest part of the build. Kenney's free pixel-art packs are public domain, so phases 2 and 3 can be built with them. The creator's own sprites replace them as they are drawn.

**The slice is also a release.** Share Level 1 as a link that family and friends can open on their own phones. A finished small game beats an unfinished big one, and it gives the creator something real to show his friends within months.

### Cut list, in order, if the project runs late

1. The staff class moves to a post-launch update.
2. Tier 3 weapons.
3. Charms.
4. Secrets that need a later element to reach.
5. Level 4 shrinks to two rooms and its boss.

**Never cut:** the element loop, the parry, the helpers, Barnaby, the Treant and Malakor. Those are the game.

### Running it as a father-and-son studio

- **Roles.** The creator is **Creative Director**: he owns the names, characters and bosses, and has the final word on "is it fun?" The adult is **Producer and Engineer**: he owns the scope, the schedule and the code.
- **The Big Idea Book.** Every new idea goes in a notebook, not into the current phase. At each gate, the Creative Director picks one or two ideas to add. This teaches the hardest skill in making games, which is choosing.
- **Graph paper sprites.** A 16 × 16 square on graph paper *is* an enemy sprite, one square per pixel. The creator can design every small enemy by hand, and it goes into the game almost unchanged.
- **A weekly studio session.** In 30 minutes, the creator plays the newest build and names one fun thing and one annoying thing. That is the whole meeting.

### Playtest rules

- **Watch, don't help.** If you have to explain something, the game needs fixing.
- **Test with players other than the creator.** Creators know too much to find the confusing parts. Use at least 3 new players at each gate, children near his age where possible.
- **Log where players die.** Write each death position to a file and look for clusters. A cluster is a design problem, not a player problem.
- **Ask three questions:** the most fun moment, the most annoying moment, and one thing they would change.

### The first four weeks

- [ ] Week 1: play the element loop as cards. Each player holds 5 element cards. Flip a monster card, then race to play its counter.
- [ ] Week 1: the creator draws the hero, the Treant and Barnaby on 16 × 16 graph paper.
- [ ] Week 2: create the Godot project with the pixel-perfect setup, and a private Git repository. Get an empty build running on his tablet, as both a PWA and an APK.
- [ ] Week 3: hero movement with coyote time, jump buffering and variable jump height.
- [ ] Week 4: attack, block and parry against one grey dummy using the touch buttons, then the first studio session on the tablet.

## 11. Story skeleton (for the Creative Director)

**The original has a world but no story, and the first draft of this bible did not flag it.** An 8-bit game needs very little: three intro screens, one line of text per boss, and one ending screen. Only the creator can answer these.

- [ ] What are the boy hero and the girl hero called? Are they one character or two friends?
- [ ] Why can the hero use all five elements when monsters have only one?
- [ ] What did Malakor do, and what does he want?
- [ ] How does Barnaby know the hero?
- [ ] What happens on the last screen?

Rule: the story is told through play. No scene runs longer than 10 seconds, and every scene can be skipped.

## 12. Asset budget

**The game needs roughly 300 sprite frames, 300 tiles, 10 music tracks and 40 sound effects.** Counting assets before building is how a producer checks that the scope is real. At about 20 minutes a frame, the sprites alone are about 100 hours of drawing.

| Asset | Count | Note |
| --- | --- | --- |
| Hero | About 40 frames | 12 actions of 2 to 4 frames. Weapons are drawn as separate overlays, so one body serves all three classes. The boy and girl heroes share it, each with their own head and colours (about 10 extra frames) |
| Enemy bodies | 5 bodies, about 8 frames each | Recoloured per element |
| Midpoint guardians | 4, about 10 frames each | Each can reuse an enemy body at double size |
| Bosses | 4 at about 20 frames, Malakor at about 40 | Built from tiles, so only the moving parts are redrawn |
| Barnaby and his camp | About 15 frames |  |
| HUD and icons | About 40 | Element icons, weapons, items, hearts, pips, and the touch buttons |
| Tilesets | 5, about 60 tiles each | 16 × 16 pixels |
| Music | 10 tracks | 5 level themes, camp, boss, final boss, title, victory jingle |
| Sound effects | About 40 | Includes one hit sound per element |

## 13. Success measures, risks and open questions

### What "passing a gate" means

| Gate | Measure | Target |
| --- | --- | --- |
| 1 | Players who name the right counter without help after 5 minutes | All |
| 2 | Testers who land a parry within their first 2 minutes | 3 of 3 |
| 3 | New testers aged 6 to 9 who finish Level 1 | All |
| 3 | Deaths to the Treant before the first win | 1 to 4 |
| 3 | Testers who swap element unprompted in the second half | At least 2 of 3 |
| 4 | Playtime for each new level | 10 to 15 minutes |

### Top risks

| Risk | Guard |
| --- | --- |
| The parry is not fun. The whole game rests on it | Gate 2 exists only to test this. Nothing else is built until it passes |
| Art takes far longer than code | Placeholder art, palette swaps, and the cut list |
| The creator loses interest during months of content work | Ship the slice as a demo. Keep the weekly session. One of his ideas goes in at every gate |
| Swapping elements mid-fight is too much for a young player | The slow-motion wheel, the hint arrow, and one new element per level |
| New ideas keep growing the game | The Big Idea Book |
| Touch buttons are too fiddly for a fast action game. This is now the biggest risk | Big buttons, vibration, the auto-attack helper, and Gate 2 run on his real tablet. If four right-thumb buttons are one too many, the Dodge button is cut and red attacks are jumped over |

### Confirmed by David

These were open questions in the last revision. The whole bible now follows these answers.

- A family project for his 7-year-old son. No commercial release and no version for adults.
- Built part-time by David, so the time estimates in section 10 stand.
- The hero is a boy or a girl, and the player can switch at any time.
