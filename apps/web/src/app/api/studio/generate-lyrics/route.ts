import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

interface GenerateLyricsBody {
  topic?: string;
  title?: string;
  style?: string;
  mood?: string;
  language?: "km" | "en";
  length?: "standard" | "extended";
  messages?: Array<{ role: "user" | "assistant"; content: string }>;
  currentLyrics?: string;
}

function buildFallbackLyrics(params: {
  title: string;
  topic: string;
  style: string;
  mood: string;
  language: "km" | "en";
  length: "standard" | "extended";
}): string {
  const { title, topic, style, mood, language, length } = params;
  const theme = topic || title || (language === "km" ? "ក្តីនឹករលឹក" : "Midnight Memories");

  if (language === "km") {
    const base = `[Intro]
(ភ្លេង ${style} អារម្មណ៍${mood} — ចាប់ផ្ដើមទន់ភ្លន់ មានព្យាណូ និងសំឡេងហ្គីតា)

[Verse 1]
រាត្រីនេះស្ងប់ស្ងាត់គិតដល់រឿង ${theme}
ខ្យល់បក់ផាត់ត្រជាក់នាំយកការចងចាំចាស់ៗ
ពន្លឺភ្លើងទីក្រុងចាំងលើផ្លូវដែលធ្លាប់ដើរ
រាល់ជំហាននៅតែឮសំឡេងបេះដូងហៅឈ្មោះ

[Pre-Chorus]
ទោះពេលវេលាកន្លងផុតទៅឆ្ងាយយ៉ាងណា
អារម្មណ៍ពិតក្នុងចិត្តមិនដែលរសាយឡើយ
គ្រាន់តែបិទភ្នែកក៏ឃើញរូបភាពគ្រាដំបូង
នៅតែភ្លឺច្បាស់ដូចទើបកើតឡើងម្សិលមិញ

[Chorus]
ច្រៀងបទនេះឡើងដើម្បីរំឭកដល់ ${theme}
ឱ្យសំឡេងតន្ត្រីនាំក្តីស្រឡាញ់ទៅដល់ឆ្ងាយ
មិនថាថ្ងៃស្អែកផ្លូវជីវិតប្រែប្រួលយ៉ាងណា
បេះដូងនេះនៅតែរក្សាពាក្យសន្យាជារៀងរហូត

[Verse 2]
មេឃរាត្រីមានផ្កាយរាប់ពាន់បញ្ចេញពន្លឺ
ដូចក្តីសង្ឃឹមដែលយើងធ្លាប់សាងរួមគ្នា
សំណើច និងទឹកភ្នែកក្លាយជាបទភ្លេងពិរោះ
បន្លឺឡើងក្នុងចិត្តរាល់ពេលដែលនឹកដល់គ្នា

[Pre-Chorus]
កុំឱ្យភាពស្ងាត់ជ្រងំលុបបំបាត់អនុស្សាវរីយ៍
សូមឱ្យភ្លេងនេះកំដរចិត្តរហូតដល់ព្រឹក
រាល់ពាក្យពេចន៍ចេញពីជម្រៅបេះដូងពិត
ផ្ញើជូនតាមរលកសំឡេងរាត្រីនេះ

[Chorus]
ច្រៀងបទនេះឡើងដើម្បីរំឭកដល់ ${theme}
ឱ្យសំឡេងតន្ត្រីនាំក្តីស្រឡាញ់ទៅដល់ឆ្ងាយ
មិនថាថ្ងៃស្អែកផ្លូវជីវិតប្រែប្រួលយ៉ាងណា
បេះដូងនេះនៅតែរក្សាពាក្យសន្យាជារៀងរហូត`;

    if (length === "extended") {
      return `${base}

[Bridge]
(ភ្លេងឡើងខ្លាំងបន្តិច — សំឡេងច្រៀងពោរពេញដោយមនោសញ្ចេតនា)
បើអាចបង្វិលពេលវេលាត្រឡប់ក្រោយវិញបាន
ចង់កាន់ដៃគ្នាម្តងទៀតក្រោមមេឃភ្លៀងធ្លាក់
និយាយពាក្យដែលធ្លាប់លាក់ទុកក្នុងចិត្ត
ថាគ្រប់វិនាទីដែលមានគ្នាគឺមានតម្លៃបំផុត

[Guitar / Instrumental Solo]
(ភ្លេង Solo ពិរោះរណ្តំចិត្ត)

[Final Chorus]
ច្រៀងបទនេះឡើងឱ្យឮពេញមេឃាអំពី ${theme}
ឱ្យសំឡេងតន្ត្រីនាំក្តីស្រឡាញ់ទៅដល់ឆ្ងាយ
ទោះពេលវេលាផ្លាស់ប្តូរអ្វីៗគ្រប់យ៉ាង
បេះដូងនេះនៅតែចងចាំមិនភ្លេចជារៀងរហូត

[Outro]
(ភ្លេងបន្ថយបន្តិចម្តងៗ)
រក្សាទុកក្នុងបេះដូង... ${theme}...
ជារៀងរហូត...`;
    }

    return `${base}

[Outro]
(ភ្លេងបន្ថយបន្តិចម្តងៗ)
រក្សាទុកក្នុងបេះដូង... ${theme}...`;
  }

  const baseEn = `[Intro]
(${style} groove, ${mood} atmosphere, warm keys and subtle rhythm building in)

[Verse 1]
Walking through the quiet lights thinking of ${theme}
Every shadow holds a trace of how we used to be
City air is cooling down beneath a silver sky
Softly playing back the words we never got to try

[Pre-Chorus]
Even as the seasons turn and fade into the night
Something in the melody keeps pulling back the light
Close my eyes and every single moment feels so near
Whispering the story that I always want to hear

[Chorus]
Let this song rise up and carry ${theme}
Every beat alive with everything I feel
No matter where the morning road may lead us from tonight
We are glowing in the rhythm like a fire in the dark

[Verse 2]
Raindrops on the windowpane keep falling out of time
Turning every memory into a quiet rhyme
From the laughter in the evening to the silence at the dawn
Every note is holding on long after we are gone

[Pre-Chorus]
Don't let the distance wash away the spark we made
Let the chorus echo loud and never let it fade
Every line is written from the truth inside my chest
Singing out the feeling that I never laid to rest

[Chorus]
Let this song rise up and carry ${theme}
Every beat alive with everything I feel
No matter where the morning road may lead us from tonight
We are glowing in the rhythm like a fire in the dark`;

  if (length === "extended") {
    return `${baseEn}

[Bridge]
(Music swells — emotional high vocal lift)
If I could stop the clock and hold this single breath
I'd rewrite every silence we left unsaid
Hands reaching out across the glowing skyline
Waiting for our hearts to beat again in time

[Instrumental Break]
(Expressive melodic solo building to the climax)

[Final Chorus]
Let this song rise up and carry ${theme}
Every beat alive with everything I feel
No matter how the years may turn or pull the stars apart
You will always be the melody inside my beating heart

[Outro]
(Soft fading piano and warm ambient reverb)
Still singing for ${theme}...
Into the midnight glow...`;
  }

  return `${baseEn}

[Outro]
(Soft fading piano and warm reverb)
Still singing for ${theme}...`;
}

export async function POST(request: NextRequest) {
  const session = request.cookies.get("kh_session")?.value;
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: GenerateLyricsBody = {};
  try {
    body = (await request.json()) as GenerateLyricsBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const language: "km" | "en" = body.language === "km" ? "km" : "en";
  const length: "standard" | "extended" = body.length === "standard" ? "standard" : "extended";
  const style = (body.style || "Khmer Pop").trim().slice(0, 80);
  const mood = (body.mood || "Romantic").trim().slice(0, 60);
  const title = (body.title || "").trim().slice(0, 120);
  const topic = (body.topic || title || (language === "km" ? "ស្នេហា និងក្តីនឹករលឹក" : "Love and midnight memories"))
    .trim()
    .slice(0, 400);

  const sectionGuide =
    length === "extended"
      ? "[Intro], [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Pre-Chorus], [Chorus], [Bridge], [Instrumental Break], [Final Chorus], [Outro]"
      : "[Intro], [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Chorus], [Outro]";

  const chatMsgs = Array.isArray(body.messages)
    ? body.messages
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
        .slice(-6)
    : [];
  const isChatMode = chatMsgs.length > 0;
  const currentLyrics = typeof body.currentLyrics === "string" ? body.currentLyrics.trim().slice(0, 900) : "";

  const systemPrompt = (
    isChatMode
      ? language === "km"
        ? `You are a friendly Cambodian AI songwriting assistant in MusicKH Lyrics Studio. Reply naturally in Khmer (or match the user's language). When writing or revising song lyrics, output clean lyrics with English section tags (${sectionGuide}) ready to apply to the editor. No markdown code fences.`
        : `You are a friendly AI songwriting assistant in MusicKH Lyrics Studio. Help brainstorm, write, or refine lyrics. When writing or revising lyrics, output clean lyrics with section tags (${sectionGuide}) ready to apply to the editor. No markdown code fences.`
      : language === "km"
        ? `You are an award-winning Cambodian songwriter. Write a complete, poetic, singable, full-length Khmer song in natural Khmer script ready for Suno AI / MusicKH AI. Use exact English section tags in brackets: ${sectionGuide}. Include brief musical cues in parentheses where helpful. Return ONLY the song lyrics with section tags, no commentary or markdown fences.`
        : `You are a chart-topping songwriter. Write a complete, vivid, singable, full-length English song ready for Suno AI / MusicKH AI. Use exact section tags in brackets: ${sectionGuide}. Include brief musical cues in parentheses where helpful. Return ONLY the song lyrics with section tags, no commentary or markdown fences.`
  ).slice(0, 1950);

  const userPrompt = (
    isChatMode
      ? [
          `Style: ${style} | Mood: ${mood} | Language: ${language === "km" ? "Khmer" : "English"} | Title: ${title || "Untitled"}`,
          currentLyrics ? `Current Editor Lyrics:\n${currentLyrics}` : "",
          "Conversation:",
          ...chatMsgs.map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content.trim().slice(0, 400)}`),
        ]
          .filter(Boolean)
          .join("\n\n")
      : `Song Title: ${title || "(create a fitting title vibe)"}
Topic / Story: ${topic}
Music Style / Genre: ${style}
Mood: ${mood}
Target Length: ${length === "extended" ? "Full-length 3.5-4.5 minute song (40-60 lyric lines)" : "Standard 2.5-3 minute song (24-36 lyric lines)"}`
  ).slice(0, 1950);

  // 0. Admin-First: call backend Gemini Vault (Admin -> AI Management -> Providers -> Google Gemini)
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const res = await fetch(`${apiBase}/song-conversion/lyrics/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: request.headers.get("cookie") || "",
      },
      body: JSON.stringify({ system_prompt: systemPrompt, user_prompt: userPrompt }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as { lyrics?: string; provider?: string };
      const text = data?.lyrics?.trim();
      if (text && text.length > 80) {
        return NextResponse.json({
          lyrics: text.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/i, "").trim(),
          provider: data.provider || "gemini-admin",
        });
      }
    }
  } catch {
    // Fall through to env Gemini or free fallback
  }

  // 1. Optional Gemini API if configured in environment
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18_000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { temperature: 0.85, maxOutputTokens: 1800 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text && text.length > 80) {
          return NextResponse.json({
            lyrics: text.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/i, "").trim(),
            provider: "gemini",
          });
        }
      }
    } catch {
      // Fall through to free AI provider
    }
  }

  // 2. Free Pollinations Text AI (OpenAI-compatible endpoint, no API key required)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18_000);
    const res = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.85,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text && text.length > 80) {
        return NextResponse.json({
          lyrics: text.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/i, "").trim(),
          provider: "pollinations",
        });
      }
    }
  } catch {
    // Fall through to structured fallback
  }

  // 3. Guaranteed structured full-length fallback
  const fallback = buildFallbackLyrics({ title, topic, style, mood, language, length });
  return NextResponse.json({ lyrics: fallback, provider: "studio-template" });
}
