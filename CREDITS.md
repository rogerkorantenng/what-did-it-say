# Credits and licences

The code is under the [MIT licence](LICENSE). Everything below keeps its own licence.

## Recordings

We cut each recording into short clips, changed it to 16 kHz mono, and added noise and a simulated hearing loss to the versions on the page. Clips made from CC BY-SA recordings are shared under the same licence. Every clip is listed in [media/SOURCES.json](media/SOURCES.json).

| Recording | By | From | Licence |
|---|---|---|---|
| [190 Park Ave, New York, NY 10017, USA - Train announcements at Grand Central](https://archive.org/details/aporee_56097_64137) | Carlo Patrao | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Emergency evacuation announcement, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Emergency_evacuation_announcement%2C_School_of_Law%2C_Singapore_Management_University_-_20170122.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Staten Island Ferry, New York, USA - Safety announcement](https://archive.org/details/aporee_66325_76950) | Peter Stets | radio aporee, Internet Archive | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) |
| [Starflyte Arrival](https://commons.wikimedia.org/wiki/File:Starflyte_Arrival.ogg) | Aebion | Wikimedia Commons | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Emergency under control announcement, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Emergency_under_control_announcement%2C_School_of_Law%2C_Singapore_Management_University_-_20170122.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Upper Bay - Safety Announcement, Staten Island Ferry](https://archive.org/details/aporee_40381_46115) | Carlo Patrao | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Starflyte Departure](https://commons.wikimedia.org/wiki/File:Starflyte_Departure.ogg) | Aebion | Wikimedia Commons | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Flight announcement-06March2013](https://commons.wikimedia.org/wiki/File:Flight_announcement-06March2013.ogg) | Subhashish Panigrahi | Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Flight cabin announcement-14February2013](https://commons.wikimedia.org/wiki/File:Flight_cabin_announcement-14February2013.ogg) | Subhashish Panigrahi | Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Testing of the public address system, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Testing_of_the_public_address_system%2C_School_of_Law%2C_Singapore_Management_University_-_20161227.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [W Bank Rd, Belfast BT3 9BY, UK - Stenaline Ferry – Belfast to Cairnryan – Pandemic Intercom](https://archive.org/details/aporee_53806_61512) | Sylvia Shale | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Pennsylvania Station, Baltimore, MD, USA - penn station (including sound of train announcement)](https://archive.org/details/aporee_34371_71581) | mzhou | radio aporee, Internet Archive | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) |

## Speech models

The browser downloads these; they are not in this repository.

- **Whisper base.en** by OpenAI, [Apache-2.0](https://huggingface.co/openai/whisper-base.en). The file we load is an 8-bit ONNX conversion of it by [onnx-community](https://huggingface.co/onnx-community/whisper-base.en_timestamped/tree/fa239a41836c3305f6beec180e5940f3823ff5b8), at that exact version. Its page names OpenAI's model as the source.
- **stt_en_conformer_ctc_small** by NVIDIA, [CC BY 4.0](https://huggingface.co/nvidia/stt_en_conformer_ctc_small). We use the 8-bit ONNX conversion by [BranchKit](https://huggingface.co/branchkit/nemo-ctc-en-conformer-small-onnx), under the same licence. Used for the prepared clips and in our tests.
- **Kokoro 82M** by hexgrad, [Apache-2.0](https://huggingface.co/hexgrad/Kokoro-82M), run through kokoro.js (Apache-2.0). This computer voice reads the ready examples in "Check my announcement" and the sentences in our tests of the wording.

## Announcement texts

Three of the ready examples in "Check my announcement", Bus, Pool and Shop, are our own words, under the MIT licence like the code. The fourth, Station, is what is said in the Grand Central recording by Carlo Patrao listed above, CC BY 3.0. The tests of the wording used 60 published announcements. Their texts belong to the people who wrote them and are not copied here; each has a link to its source in [sources-and-verdicts.json](evidence/reword/sources-and-verdicts.json).

## Data

- **Listener results** in our test of Whisper come from the [2nd Clarity Prediction Challenge dataset](https://doi.org/10.5281/zenodo.17045970), by the Clarity project. Its Zenodo page says CC BY 4.0, and the README inside the archive says CC BY-SA 4.0. We follow the stricter one, so our derived tables in [evidence/browser-whisper/](evidence/browser-whisper/) are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). No audio or listener answers from the dataset are copied here. The dataset's authors ask to be cited as: J. Barker, M. A. Akeroyd, W. Bailey, T. J. Cox, J. F. Culling, J. Firth, S. Graetzer and G. Naylor, "The 2nd Clarity Prediction Challenge: A Machine Learning Challenge for Hearing Aid Intelligibility Prediction".
- **Hearing profiles** come from NHANES, a public health survey by the US National Center for Health Statistics.

## Look

- Lettering: Gloock by Duy Dao, SIL Open Font License 1.1 (src/fonts/gloock-LICENSE.txt), from the @fontsource/gloock package.
- Interface type: Hanken Grotesk by Alfredo Marco Pradil and Hanken Design Co., SIL Open Font License 1.1 (src/fonts/hanken-grotesk-LICENSE.txt), from the @fontsource/hanken-grotesk package.
- Water, light and lettering motion: drawn in code for this project (src/ui/water.js).
- Sky, and its reflection in the water: "Belfast Sunset (Pure Sky)", photographed by Dimitrios Savva, processed by Greg Zaal, sky edits by Jarod Guest, from Poly Haven (https://polyhaven.com/a/belfast_sunset_puresky). Licence CC0 1.0, checked at https://polyhaven.com/license on 24 December 2026. Cropped to public/dusk.jpg and darkened in code.
- Painted steel (src/later/steel.webp): generated in code for this project from SVG noise.
- Ferry: drawn by hand as vector shapes for this project, in the general shape of a Staten Island ferry. It is not traced from a photograph.

## Libraries

Transformers.js (Apache-2.0) and ONNX Runtime Web (MIT) run the speech models in the browser.
