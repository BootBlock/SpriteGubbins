import type { CanvasDelivery, TargetModel } from '../types/output.ts';

/**
 * Midjourney's version flag.
 *
 * A constant rather than a literal in the wrapper, and rather than a user-facing control: a pinned
 * version goes stale by design, so it wants exactly one place to change — but no shipped preset
 * varies it, so it is not a setting. It went stale exactly as predicted: this said `--v 7` while
 * Midjourney's default moved to V8.1 on 10 June 2026 and to V8.2 on 24 July 2026.
 *
 * **What went stale with it was the flag syntax beside it**, which is the part a version constant
 * does not protect: this wrapper emitted `--style raw` while pinning a V8 version, and the flag whose
 * whole job is to stop Midjourney restyling a technical layout brief could not be relied on to apply.
 * It emits `--raw` now, which is what the Parameter List and the Raw page both give, and which the
 * Version page's chart marks supported under V8.1 and V8.2.
 *
 * **The version history that stood here was not on any Midjourney page, and it named the wrong
 * versions.** It read that raw mode "is `--raw` on the V8 line and `--style raw` on V7". No page
 * states a rename, and swept over all 105 help-centre articles the only one spelling the older form
 * is Legacy Features, whose parameter-compatibility table gives a Style row reading `raw` against V5
 * and V6 rather than V7. `utils/modelWrapperText/midjourney.ts` records that at length beside the
 * flags themselves. What holds is the lesson rather than the history: moving this constant means
 * re-checking that branch's flags against the vendor's current pages, not assuming they moved with it.
 * https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version
 * https://docs.midjourney.com/hc/en-us/articles/32859204029709-Parameter-List
 */
export const MIDJOURNEY_VERSION = '--v 8.2';

/**
 * How a request sets the canvas of every Gemini image model listed here.
 *
 * "Nano Banana image models generate 1K images by default and support 2K and 4K output", with 8K from
 * Nano Banana 3 as well, and the guide's
 * size tables list all four of this app's shapes for both models, spelled as `16:9` is.
 * https://aistudio.google.com/docs/image-generation
 *
 * **Google's pages disagree about a request that names no ratio, so the control always gives one.** The
 * API guide says the model "matches the output image size to that of your input image, or otherwise
 * generates 1:1 squares". The Cloud guide says of Nano Banana 3 that it "picks an aspect ratio from the
 * prompt (falling back to 16:9 if unspecified)", and to set the ratio "whenever you need a predictable
 * frame".
 * https://docs.cloud.google.com/gemini/platform/models/capabilities/gemini-image-generation-best-practices
 *
 * **2K rather than the largest tier.** A sheet divides one canvas among its components, so 1K leaves
 * each of them few pixels. 8K is past `MAX_IMAGE_PIXELS` at every shape, and at 4K a 16:9 sheet from Pro is
 * 5504 × 3072, which is past it too, so the Quantise tab would refuse either.
 */
const GEMINI_CANVAS: CanvasDelivery = {
  kind: 'REQUEST_RATIO',
  ratioParameter: 'response_format.aspect_ratio',
  sizeParameter: 'response_format.image_size',
  size: '2K',
  sizeGain: 'gives each component more pixels than the API’s 1K default',
};

/**
 * The generators a prompt can be written for, in selector order.
 *
 * Each entry pairs with a branch in `utils/modelWrappers.ts` that actually wraps the prompt, and
 * declares what the endpoint can do with what it is sent. Adding a model here without adding its
 * branch there offers the user a model whose output is silently unwrapped, which is the
 * half-applied edit this pairing is most prone to.
 *
 * **Every capability and ceiling here is a checkable claim about somebody else's product, so each
 * carries its source** — and a claim whose nearest page does not actually state it is worse than
 * one with no citation at all, because the link makes it look checked. Two entries were removed
 * once checked rather than left to rot, and both retirements are on a vendor deprecation table:
 * Google Imagen (`imagen-3.0-generate-002` shut down 10 November 2025; the three
 * `imagen-4.0-*-001` endpoints shut down 17 August 2026, replacement `gemini-nano-banana-3`)
 * and DALL·E 3 (`dall-e-2` and `dall-e-3` removed from the API on 12 May 2026, with the GPT
 * image models as their replacement). Both had been dead or dying while the app
 * went on offering them. https://aistudio.google.com/docs/deprecations and
 * https://developers.openai.com/api/docs/deprecations
 */
export const TARGET_MODELS: readonly TargetModel[] = [
  {
    id: 'GENERIC',
    name: 'Generic / Baseline Prompt',
    description:
      'Standard un-wrapped prompt suitable for ChatGPT, Claude, Gemini, or general LLM text-to-image workflows.',
    // No model named, so no vendor to have a page. The other three `NONE` entries are two sets of
    // open weights and an API endpoint, which are different findings wearing the same absence — see
    // `GeneratorSite`.
    generatorSite: {
      kind: 'NONE',
      note: 'This target names no particular model, so there is no generator site to open.',
    },
    capabilities: {
      deliberates: true,
      // Nobody to cite, because no model is named — and a reader pasting this into a chat model
      // that hands its render to a tool cannot obey "redraw before delivering" without a second
      // image. Checking the plan before the render is true of any target that deliberates.
      seesCanvasBeforeDelivery: false,
      emitsText: true,
      // No model is named, so no vendor has documented whether it returns alpha, and nothing is withdrawn
      // on its behalf: the reader may be pasting into a target that does (audit finding T1).
      alpha: { kind: 'NO_VENDOR' },
      canvas: { kind: 'PROMPT' },
      // The one entry with nobody to cite. It names no model, so there is no vendor page to hold a
      // figure and no product a figure would be about — which is a different answer from Midjourney
      // below, where a vendor exists and publishes none, and the reason the two are separate states
      // rather than one absent value.
      promptBudget: {
        kind: 'NO_VENDOR',
        note: 'Names no particular model, so there is no vendor to publish a length for.',
      },
    },
  },
  {
    // **The only target here that cannot draw.** The models behind ChatGPT's Chat tab give text as
    // their sole output modality and list image generation under *tools*, so a sheet arrives by a tool
    // call, and the tool guide names what is on the far side of it: "It automatically optimizes your
    // prompt and supports GPT Image models including `gpt-image-2.5-sunburst`, `gpt-image-2.5-flare`,
    // and `gpt-image-2`." So the *picture* comes from a second model, which is what the wrapper in
    // `utils/modelWrapperText/sol.ts` says.
    // https://developers.openai.com/api/docs/guides/tools-image-generation
    //
    // **In ChatGPT that second model is ChatGPT Images 2.6, and no page gives its API model id.** The
    // announcement of 4 November 2026 says "Images 2.6 is available globally today in ChatGPT and Codex
    // across all subscription tiers". So this entry names the product and stops.
    // https://openai.com/index/introducing-images-2-6/
    //
    // **The entry is named for the surface and never for a version, because the model behind it moves.**
    // It ran GPT-5.6 Sol, then GPT-6 Sol from 7 October 2026, and since 23 November 2026 "GPT-6.2 in
    // ChatGPT is powered by a version of GPT-6.2 Sol for Plus, Pro, Business, and Enterprise tiers". The
    // description names today's models, so this paragraph and that sentence are what to re-check.
    // https://help.openai.com/en/articles/6825453-chatgpt-release-notes
    //
    // The other plans have a model of their own: "Free and Go use GPT-6 Luna by default in Chat." Where
    // ChatGPT shows Chat and Work as one, "the slider starts at Instant and can show both GPT-6.2 Sol
    // and GPT-6.3 Astra", so a reader can reach that model too. All of them are text models that call
    // the same image tool, which is the one fact this entry's flags and wrapper rest on.
    // https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt
    //
    // The plans in the description are the help centre's: "All ChatGPT plans include image creation in
    // supported countries and territories", and "Images with thinking is available on ChatGPT Plus,
    // Pro, and Business." It names plans and no control, so nothing here may say that a position of the
    // reasoning slider switches that feature on.
    // https://help.openai.com/en/articles/11084440-images-in-chatgpt
    //
    // **The wrapper's protections were measured on GPT-5.6 Sol, and nothing yet shows how GPT-6.2 Sol
    // handles the hand-off.** Every docblock that reports a figure "across 27 real GPT-5.6 Sol
    // sheets" names the model the runs were made on, and keeps it. A re-run of the adherence pack is
    // what would say whether those protections still hold, so the description tells the reader to check
    // the sheet in the meantime.
    id: 'CHATGPT',
    name: 'ChatGPT',
    description:
      'ChatGPT’s Chat tab runs a version of GPT-6.2 Sol on Plus, Pro, Business and Enterprise, and GPT-6 Luna on Free and Go. Neither returns an image. Each calls an image tool, and ChatGPT Images 2.6 renders whatever that call carries, which is where adherence is lost. The wrapper names each part the call must carry unshortened. That wrapper was measured on GPT-5.6 Sol, so check the first sheet against the inventory. OpenAI say every ChatGPT plan can create images, and that images with thinking is on Plus, Pro and Business. The model reasons over the brief, so it gets the self-audit and can return a companion component map.',
    // ChatGPT's own image surface, which is where a person rather than an API client reaches this
    // model. https://openai.com/index/introducing-images-2-6/
    generatorSite: { kind: 'PUBLIC', url: 'https://chatgpt.com/images' },
    capabilities: {
      deliberates: true,
      // It sees nothing until the image tool returns, and by then the image is in front of the
      // reader, so "redraw rather than deliver" can only mean a second render or an edit of the
      // first — two images, or one that no longer matches the composition it was written to.
      seesCanvasBeforeDelivery: false,
      emitsText: true,
      // The image tool takes the option: “Transparent backgrounds are available in preview;
      // set `background: "transparent"` to request one. Use `png` (the default) or `webp`; `jpeg`
      // isn't supported with transparent backgrounds.” The model composes that call, so its wrapper tells
      // it to set the option (audit finding T1). https://developers.openai.com/api/docs/guides/tools-image-generation
      //
      // The ChatGPT side says the same of its own image surface: "ChatGPT Images can follow
      // instructions to add text, add details within the image, or make the background transparent."
      // https://help.openai.com/en/articles/11084440-images-in-chatgpt
      alpha: { kind: 'TOOL_CALL' },
      // "You can choose an aspect ratio from the menu or describe the shape you want in your prompt."
      // https://help.openai.com/en/articles/11084440-images-in-chatgpt
      canvas: { kind: 'PROMPT' },
      // The *input* ceiling, not the 1,050,000 context window: the window is input plus the
      // 128,000 output tokens reserved against it, and what this field is measured against is the
      // prompt alone. The model pages of GPT-6.2 Sol and GPT-6 Luna give the same figure.
      // https://developers.openai.com/api/docs/models/gpt-6.2-sol and
      // https://developers.openai.com/api/docs/models/gpt-6-luna
      //
      // It is also not the ceiling that binds on this target, and the one that does cannot honestly
      // be recorded here: what reaches the renderer is whatever Sol's tool call carries, which this
      // app never composes and no OpenAI page gives a length for on the ChatGPT path. Borrowing the
      // GPT Image ceiling from `GPT_IMAGE` below would measure somebody else's text with our field.
      promptBudget: {
        kind: 'CEILING',
        limit: 922_000,
        unit: 'tokens',
        note: 'Maximum input tokens — the context window, less the output tokens reserved against it.',
      },
    },
  },
  {
    // Google's current Nano Banana model: the image generation guide calls it "The latest
    // high-efficiency image generation and editing model" and says of Nano Banana 2 "Use Nano Banana 3
    // for new projects". The deprecation table names `gemini-nano-banana-3` as the replacement against
    // every retired Imagen id.
    // https://aistudio.google.com/docs/image-generation and
    // https://aistudio.google.com/docs/deprecations
    //
    // **This entry has moved with the line twice, and the id names the line for that reason.** It was
    // Nano Banana 2 (`gemini-3.1-flash-image`) until 2.1 came out on 6 October 2026, and 2.1 until this
    // model came out on 8 December 2026. 2.1 "remains available with no announced shutdown date", and it
    // is not offered beside its successor: the two take the same specification, and only this one returns
    // the alpha channel a sheet can use.
    // https://aistudio.google.com/docs/changelog
    //
    // It is a *thinking* model, as the Pro entry after it is: "Gemini 3 image models are thinking models
    // that use a reasoning process ("Thinking") for complex prompts", which "cannot be disabled in the
    // API", and the model card says "Nano Banana 3 is a member of the Gemini 3 series of models".
    // https://aistudio.google.com/docs/image-generation and
    // https://deepmind.google/models/model-cards/nano-banana-3/
    //
    // **The description's advice to raise the thinking level is Google's, for this kind of image.** The
    // Cloud guide says a higher level buys "stronger multi-constraint adherence" and names the high one
    // "for dense multilingual typography, multi-object layouts, and aligned layer decomposition". A sheet
    // is a multi-object layout, and the default is medium.
    // https://docs.cloud.google.com/gemini/platform/models/capabilities/gemini-image-generation-best-practices
    //
    // Its warning is the model card's: known limitations include "Occasional confusion around spatial
    // localisation (e.g. left/right etc.)", and the turned views of a sheet rest on left and right.
    // https://deepmind.google/models/model-cards/nano-banana-3/
    id: 'GEMINI_NANO_BANANA',
    name: 'Gemini Nano Banana 3',
    description:
      'Google’s current Nano Banana model, and the replacement Google name for the retired Imagen models. It is the only Gemini image model documented to return an alpha channel, so it can take the TRANSPARENT background key. It reasons over the prompt, so it receives the full specification including the self-audit, and it can return a companion component map alongside the image. Set its thinking level to high for a sheet: Google recommend that level for layouts of many objects, and the default is medium. Google also say it can confuse left and right, so check each turned view.',
    // The model page's own "Try in Google AI Studio" link.
    // https://aistudio.google.com/docs/models/gemini-nano-banana-3
    generatorSite: {
      kind: 'PUBLIC',
      url: 'https://aistudio.google.com/prompts/new_chat?model=gemini-nano-banana-3',
    },
    capabilities: {
      deliberates: true,
      // "The model generates up to two interim images to test composition and logic. The last image
      // within Thinking is also the final rendered image."
      // https://aistudio.google.com/docs/image-generation
      seesCanvasBeforeDelivery: true,
      emitsText: true,
      // "Available only on Gemini Nano Banana 3 (`gemini-nano-banana-3`) using the `v1beta` API version".
      // The option's default is `auto`, which "Chooses a transparent or opaque background based on the
      // prompt and input alpha channel", so the prompt alone may return alpha and the option forces it.
      // An opaque image is a JPEG unless the request asks otherwise: "Set `response_format.mime_type` to
      // `"image/png"` when you need lossless PNG output." The guide's prompting tips are why the
      // template leaves its checkerboard clause out here: "The model can paint gray-and-white squares
      // into the RGB pixels." https://aistudio.google.com/docs/image-generation
      alpha: {
        kind: 'REQUEST_PARAMETER',
        note: 'Gemini Nano Banana 3 reads the prompt to choose a transparent or an opaque background unless you choose for it. Set response_format.background to “transparent” in a v1beta request, or turn on the transparent background option of the tool you use.',
        keyedNote:
          'Gemini Nano Banana 3 returns an opaque image as a JPEG by default, which smears the key colour into the edges you cut along. Set response_format.mime_type to “image/png” in your request.',
        paintsNamedCheckerboard: true,
      },
      canvas: GEMINI_CANVAS,
      // "Input token limit 131,072", and Output "Image and Text", which is what earns the component map.
      // https://aistudio.google.com/docs/models/gemini-nano-banana-3
      //
      // The model card says "64K token input" instead. The API's own page is the one followed, and the
      // longest sheet this app composes is far inside both.
      // https://deepmind.google/models/model-cards/nano-banana-3/
      promptBudget: {
        kind: 'CEILING',
        limit: 131_072,
        unit: 'tokens',
        note: 'Model input token limit.',
      },
    },
  },
  {
    // The same family, sold as "A professional design engine with a reasoning core for
    // studio-quality 4K visuals, complex layouts, and precise text rendering" — which is what an
    // exploded component grid is. https://aistudio.google.com/docs/models
    id: 'GEMINI_PRO_IMAGE',
    name: 'Gemini 3 Pro Image / Nano Banana Pro',
    description:
      'The heavier Gemini image model, built for complex layouts and precise text rendering. It receives the same full specification and self-audit as Nano Banana 3. It can also return a component map. It is not documented to return an alpha channel, so its sheets need a coloured background key.',
    // The link Google's own model page gives as “Try in Google AI Studio”. This linked the id
    // DeepMind's Nano Banana Pro page still carries, `gemini-3-pro-image-preview`, which the
    // deprecation table shut down on 25 June 2026 with `gemini-3-pro-image` as its replacement.
    // https://aistudio.google.com/docs/models/gemini-3-pro-image and
    // https://aistudio.google.com/docs/deprecations
    generatorSite: {
      kind: 'PUBLIC',
      url: 'https://aistudio.google.com?model=gemini-3-pro-image',
    },
    capabilities: {
      deliberates: true,
      // The same interim images as Nano Banana 3, from the same page.
      // https://aistudio.google.com/docs/image-generation
      seesCanvasBeforeDelivery: true,
      emitsText: true,
      // The same finding, from the same guide: native alpha is "Available only on Gemini Nano Banana 3".
      // https://aistudio.google.com/docs/image-generation
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: GEMINI_CANVAS,
      // https://aistudio.google.com/docs/models/gemini-3-pro-image
      promptBudget: {
        kind: 'CEILING',
        limit: 65_536,
        unit: 'tokens',
        note: 'Model input token limit.',
      },
    },
  },
  {
    // ByteDance's current image model, `dola-seedream-5-5-261028` on BytePlus ModelArk, and the version
    // that replaced Seedream 5.0 here: it is the first of the line to draw a transparent sheet from a
    // prompt alone. It returns images only, so there is no channel for a component map.
    // https://docs.byteplus.com/en/docs/modelark/seedream-5-5
    //
    // **`deliberates: true` rests on ByteDance's account of the version before this one.** Of Seedream 5.0
    // Pro they say that it "independently handles logical reasoning and layout planning", and no page
    // found says so of 5.5. That is enough to send the self-audit, which asks for a check of the plan,
    // and not enough to tell the reader that 5.5 is documented to plan. A ByteDance page that says it of
    // 5.5, or that says otherwise, is what to revisit this flag on.
    // https://seed.bytedance.com/en/blog/beyond-generation-it-understands-design-introducing-seedream-5-0-pro
    id: 'SEEDREAM',
    name: 'Seedream 5.5 (ByteDance)',
    description:
      'ByteDance’s current image model, and the first Seedream that can draw a transparent sheet from a prompt. ByteDance say Seedream 5.0 Pro plans its own layout, so this target gets the full specification and the self-audit. It returns images only, so it cannot return a component map. ByteDance advise 600 English words, because a longer brief can lose details. The prompt therefore opens with a planning directive, and the notice under it says how far past that length yours is. On Dreamina, choose Seedream 5.5 in the model picker first.',
    // Dreamina is ByteDance's own consumer surface for these models, and its feature page states which
    // versions it runs: "The Seedream lineup includes 5.5 for transparent assets and repeated edits",
    // and "Check the model picker in AI Image to see the versions available to you." The path below is
    // where the older `/ai-tool/image/generate` now redirects. https://dreamina.capcut.com/tools/seedream
    generatorSite: { kind: 'PUBLIC', url: 'https://dreamina.capcut.com/ai-tool/generate/?type=image' },
    capabilities: {
      deliberates: true,
      // What ByteDance describe is planning before the render, and nothing about looking at the result,
      // so its audit is of the plan.
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // "Native RGBA images: Supports directly generating RGBA images with alpha channels from text or
      // reference images", which 5.0 did from an image alone. The tutorial has the request set
      // `background` to `transparent` and `output_format` to `png`, and "Describe the subject and
      // transparent-background requirement in the prompt", which this app's prompt does. The response
      // reports "The actual transparency type of the generated image, which can differ from the requested"
      // value, so the note says to check the file. PNG is the default format, so a colour key needs no
      // option of its own. https://docs.byteplus.com/en/docs/modelark/image-generation-api and
      // https://docs.byteplus.com/en/docs/modelark/seedream-5-5
      alpha: {
        kind: 'REQUEST_PARAMETER',
        note: 'Seedream 5.5 reads the prompt to choose a transparent or an opaque background unless you choose for it. In a request, set background to “transparent” and output_format to “png”. In another tool, turn on its transparent background option. Then check the file, because ByteDance say the result can differ from the request.',
        keyedNote: null,
        paintsNamedCheckerboard: false,
      },
      // The first of the two ways to set a size is the one ByteDance recommend, and it leaves the shape to
      // the prompt: "Specify a resolution tier and describe the image aspect ratio, shape, or intended use
      // in the prompt." https://docs.byteplus.com/en/docs/modelark/image-generation-api
      canvas: { kind: 'PROMPT' },
      // **Guidance, and it is published — which is why it is no longer silence.** ByteDance state
      // it on the `prompt` parameter itself: “Use no more than 300 Chinese characters or 600 English
      // words. Excessively long prompts may scatter information, causing the model to overlook
      // details and focus only on major elements, which can result in missing details in the
      // generated image.” That is degradation rather than truncation, so it is `GUIDANCE` and not a
      // `CEILING`, and the studio words it as a trade-off rather than as a prompt that will not
      // arrive. https://docs.byteplus.com/en/docs/modelark/image-generation-api
      //
      // **This entry is why the four states exist.** Carrying `null` made the one target whose own
      // description says long briefs lose instructions the one target that could never tell a reader
      // their brief was long — the notice keys off the budget, and `null` switches it off.
      //
      // The English half of the pair is what is recorded, because that is the language this app
      // composes in; the 300-character figure is the same advice for Chinese and would measure a
      // prompt the app never writes. A host's own cap on length is not recorded, because it is not the
      // model's and would read here as ByteDance's.
      promptBudget: {
        kind: 'GUIDANCE',
        limit: 600,
        unit: 'words',
        note: 'ByteDance advise no more than 600 English words. Past that they document the model scattering information and dropping details, not truncating the brief.',
      },
    },
  },
  {
    // Alibaba's Qwen-Image 3.0, and the tightest published ceiling this app has anything to say to:
    // 4.5K tokens, against a library running ~3,300 to ~6,800 estimated tokens compiled for it.
    //
    // **The date is the one Alibaba's own lifecycle table gives, and it is per model id.** That
    // table dates `qwen-image-3.0-pro` — the id whose page carries the ceiling below — to
    // **2026-07-20**, and the plain `qwen-image-3.0` to 2026-08-04. This comment said "released 21
    // July 2026" with nothing behind it, which is a third figure; launch write-ups say 22 July. Take
    // the vendor's table over a write-up, and name the id, because the two ids did not ship on the
    // same day. https://help.aliyun.com/en/model-studio/newly-released-models
    //
    // **The description below said the whole specification fits inside it, and it does not.** The
    // studio's opening configuration compiles to ~6,550 here — half as long again as the budget — so
    // the first thing that entry did for a reader who took it at its word was to contradict itself: the
    // sentence promised a fit and `PromptBudgetNotice` fired on the same screen. What is true is a
    // trade-off rather than a fit, and this is the one target where the trade-off is live, which is
    // where the budget notice earns its place. `constants/models.test.ts` measures the range and
    // holds the sentence to it.
    //
    // Not a thinking model — no reasoning pass is documented, and the model page lists structured
    // outputs as unsupported — so it gets the specification without the self-audit. Note that 3.0
    // shipped cloud-only: no weights, no model card, no benchmarks, unlike Qwen-Image 1.0 and 2.0.
    id: 'QWEN_IMAGE',
    name: 'Qwen-Image 3.0 (Alibaba)',
    description:
      'Built for dense structured layouts and long briefs, at a documented 4.5K tokens. That holds a sparse sheet — one facing, few components — and not the five-view directional sheet the studio opens on, which runs about half as long again. The budget notice under the prompt says where yours lands. It ends with a plain block labelled negative_prompt, which is Alibaba’s own name for a separate request field rather than part of the brief — put it in that field, or leave it out.',
    // Qwen Chat, which is Alibaba's own consumer surface for the model and the one a reader reaches
    // without an Alibaba Cloud account.
    //
    // **It is not the only place, and this comment used to say it was.** It read that the 3.0
    // release "carried no weights and no API pricing, so this is the only place a reader can use it
    // at all". The weights half holds — 3.0 shipped cloud-only. The API half does not: Alibaba
    // publish a 3.0-series API reference documenting `qwen-image-3.0-pro` and `qwen-image-3.0` as
    // callable models on Model Studio, with `text`, `negative_prompt`, `size` and `seed`. That
    // reference is what the wrapper's negative block is written for, and
    // `utils/modelWrapperText/qwen.ts` says so. The chat surface stays the `generatorSite` because
    // this field is where a *person* pastes a prompt, and an API reference is documentation rather
    // than a place to paste one — the same reading `GPT_IMAGE` below applies to OpenAI's.
    // https://help.aliyun.com/en/model-studio/qwen-image-generation-and-editing-api-reference
    generatorSite: { kind: 'PUBLIC', url: 'https://chat.qwen.ai/' },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // The 3.0 entries of the API reference state only “Image format: PNG”. Its one alpha sentence is
      // about `qwen-image-2.1-pro`, a different model, and Qwen-Image-Layered decomposes an existing
      // image rather than drawing one (audit finding T1).
      // https://help.aliyun.com/en/model-studio/qwen-image-generation-and-editing-api-reference
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      // "Supports input of up to 4.5k tokens", on Alibaba's model page for `qwen-image-3.0-pro`. The
      // figure was first taken from launch coverage and cited to an API reference that did not carry
      // it; this is the page that does.
      // https://help.aliyun.com/en/model-studio/qwen-image-3-0-pro
      //
      // **The 3.0-series API reference carries it too, and the sentence saying otherwise was wrong.**
      // This comment read that the figure was "*not* on the API reference, which states no length for
      // either `text` or `negative_prompt`". Half of that is right and the half that matters is not:
      // the 3.0 reference gives `text` as "Recommended maximum: 4,500 tokens", and states no length
      // for `negative_prompt` at all. So two vendor pages agree on the figure, and they differ in
      // force — the model page's "supports input of up to" reads as a limit, the reference's
      // "recommended maximum" as advice — while neither documents what happens past it. `CEILING` is
      // the stricter of the two readings, which is the one to record while nothing says a longer
      // prompt merely degrades.
      // https://help.aliyun.com/en/model-studio/qwen-image-generation-and-editing-api-reference
      //
      // **The 800-token sentence on the `qwen-image-api` reference does not reach this entry.** That page
      // says "For qwen-image-2.0 series models, the maximum length is 1300 tokens; for other models, it
      // is 800 tokens", and it documents the 2.0 and older series: the 3.0 series is not on it.
      // https://help.aliyun.com/en/model-studio/qwen-image-api
      //
      // No multiplier is claimed against 2.0 here, because Alibaba's own figure for the 2.0 series is
      // 1,300 tokens, which makes the widely-repeated "4.5× longer" wrong.
      promptBudget: {
        kind: 'CEILING',
        limit: 4_500,
        unit: 'tokens',
        note: 'Model input token limit.',
      },
    },
  },
  {
    // Ideogram's current image model, and the one target whose prompt is not the specification. A prompt
    // here may be "Natural language or a structured Ideogram 4.0 JSON prompt", and the specification is
    // longer than the prompt field takes, so `generatePrompt` writes the structured form
    // instead. `utils/ideogramCaption/` builds it, and the description lists what it leaves out.
    // https://developer.ideogram.ai/v2/api-reference/images/generate/ideogram-4-6
    //
    // **Magic Prompt has to be off.** Its default and `on` settings "rewrite and expand the prompt before
    // generation", and "A valid structured JSON prompt skips magic prompt unless `magic_prompt` is `on`."
    // https://developer.ideogram.ai/v2/api-reference/images/generate/ideogram-4-6
    id: 'IDEOGRAM',
    name: 'Ideogram 4.6',
    description:
      'Ideogram’s current image model. The prompt for it is JSON, with one entry and one position for each component. Paste the JSON whole. Turn Magic Prompt off, so that Ideogram does not rewrite it. The JSON is much shorter than the full specification. It does not state which component is in front or where each rig piece attaches. It does not state what the other sheets in a series contain. Check those yourself. If the text is too long, the detail of each component is cut, but no component is left out. Ideogram returns only an image, so there is no self-audit or component map.',
    // The Image app is the page a person generates on: "Click Image in the sidebar to open the Image app."
    // https://docs.ideogram.ai/create/transparent-backgrounds
    generatorSite: { kind: 'PUBLIC', url: 'https://ideogram.ai/' },
    capabilities: {
      // No Ideogram page describes a pass that checks the drawing, and the response is images.
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // "`transparent` returns images with an alpha channel, `opaque` returns a solid one, and `auto`
      // decides for you." The app has the same choice: "Open Advanced settings." and then "Set Background
      // to Transparent." Without a subscription such a result downloads as "JPEG only, which doesn't keep
      // transparency". https://developer.ideogram.ai/v2/api-reference/images/generate/ideogram-4-6 and
      // https://docs.ideogram.ai/create/transparent-backgrounds
      alpha: {
        kind: 'REQUEST_PARAMETER',
        note: 'Ideogram chooses the background itself unless you set it. In the Image app, open Advanced settings. There, set Background to Transparent. In a request, set background to “transparent”. The Image app lets you download the result as a PNG only with a subscription.',
        keyedNote: null,
        paintsNamedCheckerboard: false,
      },
      // "An exact size must have both sides a multiple of 32 and at least 256px, no side longer than 8192px,
      // a total of at most 4096x4096 pixels, and an aspect ratio of at most 6:1." The pixel floor is that
      // shortest side squared. The prompt cannot set it: "Writing **16:9**, **four images** or **transparent
      // PNG** in a description doesn't replace the corresponding app control."
      // https://developer.ideogram.ai/v2/api-reference/images/generate/ideogram-4-6 and
      // https://docs.ideogram.ai/prompting/prompting
      canvas: {
        kind: 'REQUEST_SIZE',
        parameter: 'size',
        limits: {
          edgeMultiple: 32,
          maxEdge: 8192,
          minPixels: 65_536,
          maxPixels: 16_777_216,
          maxRatio: 6,
        },
      },
      // "What to generate, up to 10,000 characters."
      // https://developer.ideogram.ai/v2/api-reference/images/generate
      promptBudget: {
        kind: 'CEILING',
        limit: 10_000,
        unit: 'characters',
        note: 'Ideogram prompt-length limit.',
      },
    },
  },
  {
    // **No figure, and how far that goes is worth stating.** Midjourney's public help centre carries
    // no prompt length in any of its 105 articles, and the only lengths it publishes anywhere are a
    // 21-second video and a 1,000-character profile bio. The widely-repeated “6,000 characters”
    // traces to third parties and to a Discord forum post, never to Midjourney, so it is not
    // recorded: the studio's opening configuration compiles to roughly 26,000 characters here, and a
    // wrong ceiling would be worse than none.
    //
    // What Midjourney do publish is qualitative, and it is the opposite of a limit: “Short and
    // simple prompts typically generate the best images with Midjourney”, and “Avoid making long
    // lists or detailed instructions; these can confuse the process”. There is no number in it to
    // measure a prompt against, which is exactly what separates this entry from Seedream's above.
    // https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics
    id: 'MIDJOURNEY',
    name: 'Midjourney',
    description:
      'Appends Midjourney flags: aspect ratio, version, --raw, a low stylisation value, because high stylisation fights a technical layout brief, and a --no list of what the sheet must not contain. The background is deliberately not on that list — the sheet needs a keyable one.',
    // The Create page, whose URL is `/imagine` rather than `/create`: the docs call it the Create page
    // in prose and link it as `/imagine`, and no `/create` URL appears anywhere in them.
    // https://docs.midjourney.com/hc/en-us/articles/33329460426765-Website-Overview
    generatorSite: { kind: 'PUBLIC', url: 'https://www.midjourney.com/imagine' },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // No page documents a transparent generation. The Editor exports “a transparent PNG of the areas you
      // erased”, which is an edit made afterwards rather than an output (audit finding T1).
      // https://docs.midjourney.com/hc/en-us/articles/32764383466893-Editor
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      promptBudget: {
        kind: 'UNPUBLISHED',
        note: 'Midjourney publish no prompt length anywhere in their documentation, only advice to keep prompts short.',
      },
    },
  },
  {
    // **It stays on SD 1.5 and SDXL although Stable Diffusion 3.5 is newer**, as decided on 22 December
    // 2026. SD 3.5 (October 2024) did not replace SDXL in use: Hugging Face counted 4,865,657 downloads
    // of SDXL base and 1,346,552 of SD 1.5 that day, against 122,067 of SD 3.5 Medium and 31,303 of SD
    // 3.5 Large, and the pixel-art adapters found are for SDXL. SD 3.5 also reads T5 beside CLIP, so it
    // would need a different prompt rather than a new name on this one.
    // The counts are each model page's own, and the adapter is the most downloaded one found.
    // https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
    // https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5
    // https://huggingface.co/stabilityai/stable-diffusion-3.5-medium
    // https://huggingface.co/stabilityai/stable-diffusion-3.5-large
    // https://huggingface.co/nerijs/pixel-art-xl
    // https://github.com/Stability-AI/sd3.5
    id: 'STABLE_DIFFUSION',
    name: 'Stable Diffusion (SD 1.5 / SDXL)',
    description:
      'Appends a negative-prompt block. It gives extra weight to the finished whole your sheet can come back as, such as a posed figure or a scenic vista, and lists shadows and other faults at normal weight. Nothing this app composes fits CLIP’s 77-token window, so a base pipeline reads the opening and discards the rest — which is why no built-in preset targets it.',
    // **Checked, and there is none.** These are weights people run themselves, and Stability's own web
    // generator is gone: `stability.ai/dreamstudio` now answers 301 to `stability.ai/brandstudio`, a
    // brand-asset tool that does not offer SD 1.5 or SDXL. A third-party front end would be a
    // recommendation this app has no business making.
    generatorSite: {
      kind: 'NONE',
      note: 'SD 1.5 and SDXL are open weights you run yourself, and Stability’s own web generator no longer exists.',
    },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // Neither model card mentions transparency; an alpha channel takes an extension the weights do not
      // ship with (audit finding T1). https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      // **Both halves of the note below are the front end's, because there is no vendor page to
      // cite.** Stability publish weights rather than a prompt syntax, which is the whole finding
      // recorded at length in `utils/modelWrapperText/stableDiffusion.ts`. The target is the weights,
      // as the entry above says; what has no vendor behind it is the *prompt* this app writes for
      // them, which is addressed to a front end. The Automatic1111 wiki states the figure and the way
      // past it in one paragraph:
      // "Typing past standard 75 tokens that Stable Diffusion usually accepts increases prompt size
      // limit from 75 to 150 … by breaking the prompt into chunks of 75 tokens, processing each
      // independently using CLIP's Transformers", each chunk "padded to 75 tokens and extended with
      // start/end tokens to 77". So the 77 is 75 of prompt between two markers, and a chunked read
      // is what "front-ends that chunk the prompt" names. This entry carried no URL at all.
      // https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/Features
      promptBudget: {
        kind: 'CEILING',
        limit: 77,
        unit: 'tokens',
        note: 'CLIP text-encoder context. A base pipeline truncates past it; front-ends that chunk the prompt read further, with weaker attention.',
      },
    },
  },
  {
    // **FLUX 3 Image Klein, the newest open image weights Black Forest Labs publish** as read on
    // 22 December 2026: "a 5.6B parameter version of FLUX 3 Image with open weights".
    // https://docs.bfl.ai/release-notes
    //
    // **The ceiling is cited to the code the note names.** `MAX_LENGTH = 4096` is declared in the text
    // encoder, which is Qwen3-VL-4B, and the tokeniser truncates to it.
    // https://github.com/black-forest-labs/flux-3-image-klein/blob/main/src/flux3/text_encoder.py
    //
    // **The weights are meant to read a rewritten prompt, never a typed one.** "Do not use either model
    // without the prompt upsampler. The model is trained on the captions it writes; a prompt sent as
    // typed gives noticeably weaker results." So the description says so. The upsampler has instructions
    // that pull two ways on a sheet: it must "keep every explicit subject, attribute, count, spatial
    // constraint", and it is to "describe up to about ten instances one by one, beyond that give the
    // exact count and arrangement". A sheet of more parts than that can come back as a count, which is
    // why the reader is told to check the caption. That is read from its instructions, not from a run.
    // https://github.com/black-forest-labs/flux-3-image-klein and
    // https://github.com/black-forest-labs/flux-3-image-klein/blob/main/src/flux3/pup_prompts.json
    id: 'FLUX',
    name: 'Flux (open weights — FLUX 3 Image Klein)',
    description:
      'The inference code for these weights has no negative prompt, so the prompt states the same constraints positively and puts them first. Black Forest Labs say to run every prompt through their prompt upsampler, because the model is trained on the captions it writes. The upsampler rewords your prompt and can merge many parts into one count, so check its caption against the component inventory. The weights read 4,096 tokens, and a large sheet’s specification is longer than that.',
    // **It stays `NONE` although Black Forest Labs serve Klein from their own API**, because this entry
    // is the weights on the reader's machine. https://docs.bfl.ai/flux_3/flux3_image_klein
    generatorSite: {
      kind: 'NONE',
      note: 'You run the FLUX 3 Image Klein weights on your own machine, for example in ComfyUI or Diffusers. For the model that Black Forest Labs host, choose _Flux (BFL API)_ below.',
    },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // No page or code of this model documents a transparent output (audit finding T1).
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      promptBudget: {
        kind: 'CEILING',
        limit: 4_096,
        unit: 'tokens',
        note: 'The MAX_LENGTH the tokeniser truncates to in Black Forest Labs’ own FLUX 3 Image Klein inference code.',
      },
    },
  },
  {
    // **FLUX 3.1 Image, the newest hosted image model** as read on 22 December 2026. It is a separate
    // entry from the weights above because the two differ in what this app tells a reader: the weights
    // truncate at a figure their code states and want an upsampler, and this endpoint does neither.
    // https://docs.bfl.ai/flux_3_1/flux31_image_overview
    //
    // **No prompt length is published for it.** The request schema describes `prompt` only as "Free-form
    // prompt describing the image.", with no maximum. The 32K this entry used to state was FLUX.2's.
    // https://docs.bfl.ai/api-reference/utility/generate-an-image-with-flux-3-1
    //
    // The same schema lists no negative prompt; `utils/modelWrapperText/flux.ts` argues what follows.
    id: 'FLUX_API',
    name: 'Flux (BFL API — FLUX 3.1 Image)',
    description:
      'Black Forest Labs’ hosted FLUX 3.1 Image. It has no negative prompt, so the prompt states the same constraints positively and puts them first. Set the output format to PNG, because the default is JPEG and its compression smears the key colour into the edges of your sprites.',
    // "Try in Playground", on the model's own overview page.
    // https://docs.bfl.ai/flux_3_1/flux31_image_overview
    generatorSite: { kind: 'PUBLIC', url: 'https://playground.bfl.ai/' },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // `output_format` takes `jpeg` or `png`, and no field asks for alpha.
      // https://docs.bfl.ai/api-reference/utility/generate-an-image-with-flux-3-1
      alpha: { kind: 'UNDOCUMENTED' },
      // `aspect_ratio` names all four of this app's shapes, and left at `auto` it is "chosen from the
      // prompt". `2k` is the pixel area of a 2048 square, the tier `GEMINI_CANVAS` recommends for its
      // reasons. `resolution` has no fixed default either: left at `auto` it too is "chosen from the
      // prompt". https://docs.bfl.ai/api-reference/utility/generate-an-image-with-flux-3-1
      canvas: {
        kind: 'REQUEST_RATIO',
        ratioParameter: 'aspect_ratio',
        sizeParameter: 'resolution',
        size: '2k',
        sizeGain: 'gives the sheet the pixels of a 2048 square, where the model otherwise chooses a size',
      },
      promptBudget: {
        kind: 'UNPUBLISHED',
        note: 'Black Forest Labs publish no prompt length for FLUX 3.1 Image.',
      },
    },
  },
  {
    // Replaces the DALL·E 3 entry, which OpenAI shut down on 12 May 2026. **This entry is the Images
    // API endpoint, not ChatGPT** — a distinction it spent its first release blurring, by declaring
    // the capabilities of an image model called directly while sending the reader to chatgpt.com,
    // where the prompt is read by a thinking chat model and the picture arrives from a tool call.
    // That arrangement already has an entry: it is `CHATGPT` above. So the two are split the
    // way `FLUX` and `FLUX_API` are, by the surface a reader reaches the weights through.
    //
    // **It names GPT-Image-2.6, which OpenAI released on 4 November 2026, as one entry for two models.**
    // The prompting guide says "GPT-Image-2.6 Flare is the smaller model for workflows where speed matters
    // most. GPT-Image-2.6 Sunburst is the base model for workflows that need more detail or precise
    // edits." They take the same prompt text and declare the same capability flags, so a second entry
    // would offer the reader a choice this app's output does not vary on: the `model` parameter is the
    // caller's. The description recommends Sunburst because the guide does "if the image must meet
    // demanding requirements for detail, layout, or edit accuracy", which a sheet does.
    // https://developers.openai.com/api/docs/guides/image-prompting
    //
    // **`complexity` is a request option too, and its default is the one a sheet wants.** It controls
    // "how much the image model plans before rendering", OpenAI say that "Higher complexity can help with
    // dense text, complex layouts, and relationships between objects", and "If you omit `complexity`,
    // both models use `high`." That planning is not the pass `deliberates` declares: no page says that it
    // carries out a check written into the prompt.
    // https://developers.openai.com/api/docs/guides/image-generation
    //
    // Both model pages settle both capability flags below. They give the output modalities as image
    // alone, so there is no channel a component map could come back through, and the only endpoints they
    // mark supported are `v1/images/generations` and `v1/images/edits`, so there is no conversational
    // pass in which it could check its own work. Being the model that the Responses API's *image tool*
    // renders with is the far side of the hand-off `CHATGPT` above describes, and is not that pass.
    // https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst and
    // https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
    //
    // **OpenAI document a limitation that is precisely this app's brief**, and the description says
    // so because a reader choosing a target deserves it: "Despite improved instruction following,
    // the model may have difficulty placing elements precisely in structured or layout-sensitive
    // compositions." A sheet of isolated components on a grid is exactly that, which is the nearest
    // thing to a vendor's account of the adherence this app keeps measuring.
    // https://developers.openai.com/api/docs/guides/image-generation
    id: 'GPT_IMAGE',
    name: 'GPT Image 2.6 (OpenAI Images API)',
    description:
      'OpenAI’s image models as the Images API serves them: Sunburst for detail and layout, Flare for speed. Choose Sunburst for a sheet. Leave its complexity option at the default, high, because OpenAI say it can help with complex layouts. Both return an image and nothing else, so this target gets the specification without the self-audit or the component map. OpenAI also say the model may struggle to place elements precisely in a layout-sensitive composition. A component grid is one. To paste into ChatGPT, choose the ChatGPT target instead, because that is a different path.',
    // **Checked, and there is none.** Every endpoint the model page marks supported takes a request
    // rather than a person, and OpenAI publish no playground in front of them — the API reference is
    // documentation rather than a place to paste a prompt. ChatGPT Images is not this endpoint and
    // cannot stand in for it: OpenAI's release notes give that surface *images with thinking*, where
    // "When given more time to think, it can plan and refine image outputs before generating them"
    // — which is a deliberating pass, the opposite of what the flags below declare, and the hand-off
    // `CHATGPT` exists to describe.
    // https://help.openai.com/en/articles/6825453-chatgpt-release-notes
    generatorSite: {
      kind: 'NONE',
      note: 'OpenAI run no page that generates through the Images API. ChatGPT’s own image surface is the _ChatGPT_ target.',
    },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // "For transparent backgrounds, set `background: "transparent"` and use `output_format: "png"` or
      // `"webp"`." A request option rather than prompt text, so the Background Key control tells the
      // reader to set it (audit finding T1). OpenAI's own check is "For transparent PNG or WebP, check the
      // decoded alpha channel." https://developers.openai.com/api/docs/guides/image-generation and
      // https://developers.openai.com/api/docs/guides/image-prompting
      alpha: {
        kind: 'REQUEST_PARAMETER',
        note: 'GPT Image returns an alpha channel only when your request sets background to “transparent” and output_format to “png” or “webp”.',
        // The image generation guide's own default is PNG, so a colour key needs no second option.
        keyedNote: null,
        paintsNamedCheckerboard: false,
      },
      // The image generation guide: “Width and height must be multiples of 16, the aspect ratio must be
      // between 1:3 and 3:1, and neither edge may exceed 3840 pixels. The total pixel count must be
      // between 655,360 and 8,294,400 (4K). For GPT-Image-2.5, resolutions above `2560x1440` are
      // experimental.” The last sentence names 2.5 alone, so 2.6 takes the whole range. The prompt's own
      // canvas line cannot move the dimensions this request option sets, so the Aspect Ratio control
      // states the size to ask for. https://developers.openai.com/api/docs/guides/image-generation
      canvas: {
        kind: 'REQUEST_SIZE',
        parameter: 'size',
        limits: {
          edgeMultiple: 16,
          maxEdge: 3840,
          minPixels: 655_360,
          maxPixels: 8_294_400,
          maxRatio: 3,
        },
      },
      // "The maximum length is 32000 characters for the GPT image models." Recorded in characters
      // because that is the unit OpenAI states it in, and cited to OpenAI's own OpenAPI file, whose
      // sentence names the family rather than a version and whose `model` enum lists both 2.6 models. The
      // rendered reference draws from the same file.
      // https://github.com/openai/openai-openapi/blob/master/openapi.yaml
      promptBudget: {
        kind: 'CEILING',
        limit: 32_000,
        unit: 'characters',
        note: 'Images API prompt-length limit.',
      },
    },
  },
];
