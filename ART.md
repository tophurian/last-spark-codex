# Art direction for Last Spark

[Open the animated gallery](https://tophurian.github.io/last-spark-codex/gallery.html) · [Play](https://tophurian.github.io/last-spark-codex/)

The art starts with the character descriptions from the game design. The game uses two original illustrations made with the built-in OpenAI image generator. Both were generated from text with no image references. The following prompts are reproduced verbatim.

## The terrace

[Full-size background](terrace.png)

> Make a beautiful hand-crafted full-bleed 16:9 widescreen pixel art BACKGROUND environment for a polished retro co-op fantasy dungeon game's character selection. No text, no HUD, no interface, no logo, no characters. Crisp clusters of square pixels akin to masterful 16 bit pixel art, effectively 480x270 resolution, dark blue, rich turquoise, deep violet, small hot amber accents. A view from the inside of an enormous open, overgrown ancient stone arch on a mountain temple at magical blue-hour night looking out towards a distant mossy ruined citadel with lit golden windows, tiny golden stars and a shooting star above layers of atmospheric blue silhouettes of mountains and clouds. Frame the view with massive beautifully pixel-shaded ornate weathered stone columns with trailing vines at the far left and far right edges, two small burning brilliant golden braziers at left and right near the lower third, bright amber fireflies, tufts of turquoise foliage, hanging vines in corners silhouetted. Strong foreground midground background separation. At the bottom 27 percent of the image is a shadowy ancient uneven stone terrace of large rectangular pixel stone paving running all the way across foreground lit by torchlight from both sides. No objects in the middle foreground. Keep central 60 percent of composition simple, calm deep saturated blue sky with stars at top fading into luminous atmospheric turquoise mountains towards horizon. Leave space for a title which will be added later. Vivid, charming, nostalgic, lush intricate details at edges, bold silhouette, clean sharp clusters, very appealing high-end indie pixel art, no smooth rendering, no blur, no black margins.

## The five portraits

[Full-size transparent portrait strip](lineup.png)

> Create an original wide character SELECT portrait atlas. Transparent background. Single horizontal row of FIVE separate expressive fantasy heroes, facing front at a slight three-quarter angle toward the viewer, drawn from chest up. Every hero is isolated with a generous transparent gap from its neighbors. All five at equal visual scale. Lay out centered at 10%, 30%, 50%, 70%, and 90% of the canvas width. Entire heads, shoulders, hair and hats in frame. Tight bust crops with flat bottom cutoffs on a common baseline. Nothing wraps to second row. Match a vibrant high-end 32-bit pixel-art RPG character select screen, with sharp chunky pixel clusters, precise 2-pixel midnight blue outlines, 3 to 5 shades per color, brilliant rim lighting, clear silhouettes and charming faces with readable big eyes, limited color palette. Punchy and heroic, detailed pixel sprites, no blur or brushstrokes. No border, background, panels, words, letters, sparkles or props. From left to right EXACTLY:
> 1. Spirited young adult male human adventurer with expressive eyes, tousled short dark chestnut hair swept up, tan skin, bright teal tunic, leather shoulder pad and a flowing vermilion red scarf, smiling confidently.
> 2. Ancient friendly mechanical spider Guardian, rounded heavy bronze armor with layered plating, a very bright electric blue glowing central glass optic flanked by smaller side eyes, luminous blue cracks in metal and visible angular spider legs, no human face.
> 3. Mysterious faceless hooded Rift Walker sorcerer, a dark void under a deep royal violet cowl with two small hot pink glowing eyes, angular gold trim and amethyst brooch.
> 4. Friendly living green saguaro cactus with upright curved cactus arms, yellow spines, friendly black eyes and confident grin, red desert flower on head, red cowboy bandana.
> 5. Brave anthropomorphic armadillo adventurer with a warm orange copper banded shell, long plated snout, upright ears and bright turquoise scarf.
> Professional game-ready hand-crafted sprite portraits on transparency.

## Animated sprites

For play, the smaller sprites need readable silhouettes and consistent motion in every direction. Three Node scripts draw them from geometry and color palettes. They require no source images. The drawings in these scripts are editable.

- [Hero rigs](tools/heroes.mjs) produce 46 sheets. A sheet holds four frames in each of eight directions. A blue lens distinguishes the bronze Guardian from the hostile machines. The Cactus has a flower and a red bandana. The Armadillo's plated shell curls into its own rolling animation.
- [Enemies and ruins](tools/ruins.mjs) draw 31 Guardians, ten boss bodies and six terrain textures. Each machine has four animation frames facing each of four directions. The Reflection Guardian carries a curved mirror. Broken gold rims and solid green rims distinguish the Void Guardian’s real and false holes even without color. The [renderer](world.js) adds live attack warnings, light, shadow, ramps, hazards, doors and the isometric map.
- [Animated braziers](gallery.html#braziers) share the heroes' dark outlines and the Guardian's bronze highlights. Each flame cycles through 12 poses. The two at the exit turn turquoise when the room is clear. Carved pillars and gate fittings repeat the same diamond motif.
- [Equipment](tools/icons.mjs) draws 27 weapons, eight team relics and seven parts. The item type determines the silhouette. Each item uses the same drawing on the floor and in the backpack.
- [Melee animations](https://tophurian.github.io/last-spark-codex/gallery.html#swings) use the same renderer as the game. Grips and heads keep their proportions as reach changes. The whip pays out individual links and the flail's chain bends behind its weight.
- The [title and button icons](art.js) and [app emblem](spark.svg) use vector paths. Silkscreen and Chakra Petch are local fonts with licenses in the fonts folder.

To rebuild the sprite sheets and mark the update, run the following in Node 22 or newer.

```sh
node tools/heroes.mjs
node tools/icons.mjs
node tools/ruins.mjs
node tools/stamp.mjs "Updated sprites"
```
