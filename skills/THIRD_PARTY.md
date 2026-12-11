# Third-party skills

The vendored skill folders below are unmodified copies of public repositories. The upstream
LICENSE files were not part of the `skills` CLI install (skills 1.7.0, 2026-09-28), so the
licences are recorded here. Check upstream before redistributing.

| Upstream | Licence | Skills in this repo |
|---|---|---|
| https://github.com/heygen-com/hyperframes | Apache-2.0 | video/hyperframes, video/hyperframes-cli, video/hyperframes-core, video/general-video, video/faceless-explainer, captions/embedded-captions, audio/hyperframes-audio, motion/hyperframes-animation, motion/hyperframes-keyframes, motion/motion-graphics, design/hyperframes-creative |
| https://github.com/charlie947/motion-graphics-skills | MIT | video/reel-export, motion/motion-effects, motion/motion-brief-writer, motion/animated-chart, motion/apple-launch-film, motion/launch-video, motion/loop-cover, motion/milestone-reveal, motion/model-showdown, motion/newsletter-promo, motion/title-sequence-3d, motion/vox-explainer, design/brand-intake |
| https://github.com/emilkowalski/skills | MIT | design/apple-design, design/animation-vocabulary, design/improve-animations, design/review-animations |

Bundled assets inside them keep their own licences: the embedded-captions fonts are OFL
(licence files next to the fonts), and GSAP builds referenced by the HyperFrames templates are
under the GreenSock standard licence.

The Remotion template (`templates/remotion-scenes`) loads its fonts (Fraunces, Inter, IBM Plex Mono
and others, all OFL) from Google Fonts at render time; none are bundled.
