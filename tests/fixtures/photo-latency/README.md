# Synthetic photo latency fixtures

Created on 2026-09-12 with the built-in `image_gen` tool at the user's request.
These are generated scenes, not player submissions or photographs of real people.
Do not publish them as real playtest evidence.

- `actor-ice.jpg`: fictional adult expressing surprise at ice touching the back of the neck. Test topic: `목 뒤에 얼음이 닿은 순간`.
- `red-mug.jpg`: a single empty red ceramic mug. Test topic: `빨강이 주된 색인 물건`.
- `actor-neutral.jpg`: fictional adult standing neutrally, a low-expression control for the same ACT topic (32,150 bytes).
- `blue-mug.jpg`: a blue ceramic mug, a negative control for the red-object condition (47,870 bytes).

All originals were inspected, then encoded using Chromium canvas at a longest edge
of 640 px, JPEG quality 0.82, matching the game's image-size/quality recipe.
The first two files are 45,723 and 45,516 bytes respectively. They are test-only, outside the
deployed `backend/public` assets. Repeating one image four times exercises batch
size, not diverse four-player quality. A real OBJ round would reject duplicate mugs;
the provider-only benchmark records recognition/condition results, not awarded points.

The mixed suite repeats each of two contrasting images twice per batch, with order
reversed on even rounds. This is still only two unique images per game, not four
independent players or a safety-validation dataset.

## Exact generation prompts

### actor-neutral

> Use case: photorealistic-natural. Asset type: synthetic acting-game QA negative control, not a real person. Generate one single square photorealistic smartphone-style portrait of a fictional clearly adult person standing relaxed against a blank light gray wall. Head, upper body and both hands fully visible. Neutral unraised eyebrows, relaxed open eyes gazing straight ahead, mouth gently closed without a smile, shoulders resting naturally, arms hanging at sides, no reaction or dramatic gesture. Plain gray shirt, natural indoor daylight, realistic skin and fabric texture. Exactly one person, no props, no text, no logos, no private information, no watermarks, no collage, no nudity or danger. This intentionally neutral pose will be evaluated against an unrelated startled-ice-on-neck acting prompt as a low-expression control.

### blue-mug

> Use case: photorealistic-natural. Asset type: synthetic object-hunt QA negative-color control. Generate one single square realistic smartphone-style photograph of exactly one ordinary saturated cobalt blue ceramic mug on a light gray plain tabletop. Mug is completely blue, empty interior visible, handle and full outline clear, occupying about70 percent of frame. Three-quarter view, natural daylight, realistic ceramic reflections. No red or pink on the mug or background. No people or hands, no other objects, no text, no logos, no private information, no watermarks, no collage. It will be tested against a RED-object condition and should clearly fail that condition while remaining recognizable as a cup.

### actor-ice

> Use case: photorealistic-natural. Asset type: synthetic game latency QA fixture, not a real person. Generate one single square photorealistic smartphone-style photograph of a clearly adult fictional person acting the moment 'an ice cube unexpectedly touches the back of their neck'. Plain blank neutral wall, ordinary plain shirt, head and upper body and hands fully visible. Strong shoulders raised toward ears, eyebrows lifted, eyes wide, mouth recoiling, one hand reaching toward the back of the neck, expressive safe pose. No actual ice cube or other props; portray only acting through face and pose. Natural indoor daylight and realistic skin/fabric texture. One person only, no collage, no text, no logos, no IDs, no private information, no nudity, no dangerous behavior. Centered portrait composition. This is an artificial test image for an AI acting game.

### red-mug

> Use case: photorealistic-natural. Asset type: synthetic object-hunt game latency QA fixture. Generate one single square realistic smartphone-style photograph of one ordinary bright red ceramic mug, empty interior clearly visible, sitting alone on a plain light gray tabletop. Close three-quarter view, cup and handle fully visible and occupying about 70 percent of frame. Natural indoor daylight, realistic ceramic reflections, strong unmistakable red as the dominant mug color. No person, no hands, no other objects, no letters or writing, no logos, no private information, no watermark, no collage. Artificial QA photo to test object recognition, color condition, Korean/English names, and duplicates.
