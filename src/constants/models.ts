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
    // **These two entries name FLUX.2, and FLUX 3 Image has now shipped in both of their forms.**
    // The release notes date FLUX 3 Image to 1 October 2026, on one endpoint that generates, edits
    // and combines references, and FLUX 3 Image Klein to 15 October 2026 — "a 5.6B parameter version
    // of FLUX 3 Image with open weights". This comment said the entries stayed on FLUX.2 because
    // nothing announced FLUX 3 Image, which was true when written and is not now. Everything the two
    // entries tell a reader is still true of FLUX.2, which they name; moving them to FLUX 3 means
    // re-establishing the encoder, the ceilings and the negative-prompt argument from Black Forest
    // Labs' pages and code, and is issue #507. https://docs.bfl.ai/release-notes
    //
    // **A previous wording said FLUX 3 Video was "generally available" and FLUX 3 Image "in limited
    // early access", and the pages say neither.** It was written uncited and a citation was added
    // to it later without re-reading the paragraph against the page, which is the very failure the
    // header above names: a link makes a claim look checked whether or not it was.
    //
    // **This entry described FLUX.1 for eight months after FLUX.2 replaced it** (25 November 2025,
    // https://bfl.ai/blog/flux-2).
    // Its note named a T5 encoder and a 77-token CLIP window, and FLUX.2 has neither: `flux.2-dev`
    // loads `Mistral3SmallEmbedder` and every `flux.2-klein-*` loads `Qwen3Embedder`, with no CLIP
    // in the stack at all. The 512 survived the generation change by coincidence rather than by
    // still being checked.
    //
    // **The ceiling is cited to the code the note names.** `MAX_LENGTH = 512` is declared in
    // `src/flux2/text_encoder.py`, and both embedders tokenise against it with truncation enabled,
    // which is why one figure covers [dev] and [klein]; `src/flux2/util.py` is where each variant
    // picks its embedder. This was previously cited only to a deepwiki page — a machine-generated
    // reading of that repository — while the note beside it claimed the repository itself. The
    // repository is public, so cite it. FLUX.1's two figures come from the same place: `src/flux/`
    // `cli.py` loads T5 at 256 for Schnell and 512 for everything else.
    // https://github.com/black-forest-labs/flux2/blob/main/src/flux2/text_encoder.py
    //
    // **Black Forest Labs addressed FLUX.2's negative prompts in two places for a while, and this
    // paragraph said there was one.** It read that what they say "is written for the hosted tier, and this entry is
    // not it", that their guide "addresses no open weight in any of its advice", and that the one
    // place [dev] appears is a Quick Reference multi-reference count. The tier-titled guide is still
    // as described — "Prompting Guide - FLUX.2 [pro] & [max]", no token limit, `[dev]: ~6` in the
    // Quick Reference. https://docs.bfl.ai/guides/prompting_guide_flux2
    //
    // The second guide is the family-scoped FLUX Prompting Guide, and **it is now written for FLUX 3
    // Image, with FLUX.2 in one section of its reference page.** This paragraph quoted its scope as
    // covering FLUX.1 to FLUX.2, its Technical Parameters page as hedging about most FLUX models, and
    // the same page as advising [klein] by name. As read on 16 October 2026 the summary opens "Prompt
    // FLUX 3 Image with text, reference images, and optional bounding boxes", and the technical page
    // says "FLUX 3 Image has no negative prompt field." What it keeps for FLUX.2 is on its Prompt
    // Reference page: under "FLUX.2 [pro] & [max]" it lists "No negative prompts supported", and under
    // "FLUX.2 [klein]" it says "What you write is exactly what the model receives" — still nothing on
    // negative prompts for an open weight. https://docs.bfl.ai/guides/prompting_summary,
    // https://docs.bfl.ai/guides/prompting_unified_technical and
    // https://docs.bfl.ai/guides/prompting_unified_reference
    //
    // **The conclusion holds, and the argument is the one this entry already made.** The guide never
    // settled [dev] and [klein], so the reference implementation always did, and it still does. The
    // CLI exposes no negative field, and classifier-free guidance runs its unconditional branch on
    // the empty string, which `denoise_cfg` documents as the concatenation of an empty prompt with
    // the real one. The FLUX.2 [dev] model card was not re-checked this pass: Hugging Face answers
    // 401 for that repository's README without an accepted licence, so the sentence claiming it says
    // nothing about prompting is left out rather than restated.
    id: 'FLUX',
    name: 'Flux (open weights — FLUX.2 dev / klein)',
    description:
      'Separate from Stable Diffusion because Black Forest Labs’ own FLUX.2 inference code offers no negative prompt at all — the SD block would be silently discarded — so the same constraints are restated positively, and stated first because only the first 512 tokens are read. A sheet specification is several times that long, so the library ships no preset aimed at these weights.',
    // **Black Forest Labs do serve [klein], and the note here used to deny it.** It read that both
    // variants "are open weights you run yourself, so there is no vendor page that generates with
    // them", and the comment above it that "Black Forest Labs' playground generates with the hosted
    // tier". Their Playground help article lists the models it generates with as "FLUX.2 [max],
    // [pro], [flex], [klein], FLUX.1 Kontext [pro]/[max], or FLUX 3 for video", and calls [klein]
    // "the fastest FLUX model, great for rapid iteration"; their quick start documents three [klein]
    // endpoints — `/flux-2-klein-4b`, `/flux-2-klein-9b-preview` and `/flux-2-klein-9b`. The
    // `FLUX_API` entry below already said as much, in the sentence noting they "also serve [klein]
    // from their own API".
    // https://help.bfl.ai/articles/8667153955-what-is-the-bfl-playground and
    // https://docs.bfl.ai/quick_start/generating_images
    //
    // **It stays `NONE` anyway, and the reason is the ceiling rather than the count.** What the
    // Playground serves is a *hosted* [klein], which is the surface `FLUX_API` describes and which
    // reads 32K tokens; this entry is the weights on your own machine, whose `MAX_LENGTH` stops at
    // 512. Pointing this target's button at that page would hand a reader a prompt budgeted for 512
    // tokens and a surface that reads sixty times that — which is the exact defect that made these
    // two separate entries. So the note now says what is true of each variant instead of denying
    // the page exists. [dev] is the half that was never wrong: `/flux-dev` in that endpoint list is
    // FLUX.1 [dev], and the Playground article names no FLUX.2 [dev] among its selectable models.
    generatorSite: {
      kind: 'NONE',
      note: 'These are the FLUX.2 weights on your own machine, which read 512 tokens. The hosted [klein] in Black Forest Labs’ Playground reads the whole prompt, and is the _Flux (BFL API)_ target below.',
    },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // Black Forest Labs document no transparent output for FLUX.2; the one alpha channel in their
      // documentation is an inpainting *input* to FLUX.1 Fill (audit finding T1). https://docs.bfl.ml/llms-full.txt
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      promptBudget: {
        kind: 'CEILING',
        limit: 512,
        unit: 'tokens',
        // Deliberately sourced from Black Forest Labs' own inference code rather than a model card:
        // `MAX_LENGTH` is 512 across every open-weight variant. FLUX.1 dev happens to match it via
        // T5, and Schnell reads 256, so this ceiling is the safe one for a local Flux of any vintage.
        // The note names the file so a reader can check the figure where it is declared, which is
        // the half the entry was missing while it cited a third-party wiki for it.
        note: 'The MAX_LENGTH the tokeniser truncates to in Black Forest Labs’ own FLUX.2 inference code, shared by [dev] and [klein]. FLUX.1 dev matches it; Schnell reads 256.',
      },
    },
  },
  {
    // The hosted tier, and the reason `FLUX` could not stay one entry: Black Forest Labs advertise
    // 32K text input tokens for FLUX.2, and a single 512-token entry told a [pro] user their prompt
    // was seven times over a ceiling that does not apply to them. https://bfl.ai/models/flux-2
    //
    // **That 32K is stated unscoped, and reading it as the hosted tier's is this app's inference.**
    // The page lists [max], [pro], [flex], [klein] and [dev] together and attributes the figure to
    // none of them. What rules the weights out is not the page but the code: `MAX_LENGTH` truncates
    // every open-weight prompt at 512, as the `FLUX` entry above records. Black Forest Labs also
    // serve [klein] from their own API, so the word "hosted" does not buy the figure either — this
    // entry names [pro], [max] and [flex] because those are the three the 512 demonstrably cannot
    // bind. If a per-variant figure is ever published, cite that and delete this paragraph.
    // https://docs.bfl.ai/quick_start/generating_images
    //
    // **The marketing page is the only citation again.** A second paragraph here cited the FLUX
    // Prompting Guide's *Building a prompt* page as stating the same 32K figure under a *Prompt
    // length* heading. As read on 16 October 2026 that page describes FLUX 3 Image, its *Prompt
    // length* section gives no figure, and neither does the guide's Prompt Reference page, which is
    // where its FLUX.2 advice now sits. The model page still reads "32K text input tokens", so the ceiling stands on it alone.
    // https://bfl.ai/models/flux-2
    //
    // **The negative-prompt claim is scoped to the guide that makes it**, and this entry is the
    // three models that guide speaks to. Its title names [pro] and [max], and its Quick Reference
    // addresses [flex] directly — a guidance range, a step count and a multi-reference figure — so
    // all three variants named here are inside what it advises. What it advises nowhere is an open
    // weight, which is why the `FLUX` entry above argues from the inference code instead. No FLUX.2
    // endpoint Black Forest Labs document takes a negative prompt parameter either.
    // https://docs.bfl.ai/guides/prompting_guide_flux2
    id: 'FLUX_API',
    name: 'Flux (BFL API — FLUX.2 pro / max / flex)',
    description:
      'Black Forest Labs’ hosted FLUX.2 tier, which reads 32K tokens — so the whole specification fits. The same positive restatement as the open weights, since Black Forest Labs’ prompting guide for this tier states that FLUX.2 does not support negative prompts.',
    // The BFL Playground, which Black Forest Labs name as the place to try the hosted tier without
    // writing code. https://help.bfl.ai/articles/8667153955-what-is-the-bfl-playground
    generatorSite: { kind: 'PUBLIC', url: 'https://playground.bfl.ai/' },
    capabilities: {
      deliberates: false,
      seesCanvasBeforeDelivery: false,
      emitsText: false,
      // The same finding for the hosted tier: its `output_format` takes `jpeg`, `png` and `webp`, and no
      // parameter asks for alpha. https://docs.bfl.ml/api-reference/models/generate-or-edit-an-image-with-flux2-[pro]
      alpha: { kind: 'UNDOCUMENTED' },
      canvas: { kind: 'PROMPT' },
      promptBudget: {
        kind: 'CEILING',
        limit: 32_000,
        unit: 'tokens',
        note: 'Advertised FLUX.2 text input limit, stated for the family rather than per variant.',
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
