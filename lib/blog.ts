/**
 * Blog posts. Kept as typed data (no MDX dependency): paragraphs support
 * **bold** and [links](/path) inline.
 */

export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'tip'; title: string; text: string }

export type CoverMotif = 'bubbles' | 'shield' | 'wave' | 'globe' | 'signal'

export interface Post {
  slug: string
  title: string
  description: string
  date: string
  category: 'Guides' | 'Safety' | 'Language' | 'Behind the scenes'
  motif: CoverMotif
  body: Block[]
}

const LAUNCH = '2026-12-05'

export const POSTS: Post[] = [
  {
    slug: 'how-to-start-a-conversation-with-a-stranger',
    title: 'How to start a conversation with a stranger (without it being awkward)',
    description:
      'The first ten seconds of a call with someone new are the hardest. Openers that work, questions that keep it going, and when to move on.',
    date: LAUNCH,
    category: 'Guides',
    motif: 'bubbles',
    body: [
      {
        type: 'p',
        text: 'The first ten seconds of a call with a stranger are the hardest part. You both say hi, there is a pause, and somebody says “so…”. The good news: that pause is completely normal, and a little preparation gets you past it almost every time.',
      },
      { type: 'h2', text: 'Start with what you already share' },
      {
        type: 'p',
        text: 'On Voxly, if you both added the same interest, you will see it at the top of the call. That is your opener, ready-made. Both picked #cricket? Try “Okay, important question: who is the most overrated player right now?” Both on #anime? “What’s the one show you’d make me watch?”',
      },
      {
        type: 'p',
        text: 'No shared interest? Their country is the next best thing. “What’s something people always get wrong about where you live?” works far better than “where are you from?”, because you already know the answer to that one.',
      },
      { type: 'h2', text: 'Ask questions that need more than one word' },
      {
        type: 'p',
        text: 'Yes-or-no questions end conversations. Open questions start them. A few swaps:',
      },
      {
        type: 'ul',
        items: [
          'Instead of “How are you?”, try “What’s been the best part of your day?”',
          'Instead of “What do you do?”, try “What do you wish you were doing right now?”',
          'Instead of “Do you like music?”, try “Recommend me one song, quick, no thinking.”',
        ],
      },
      { type: 'h2', text: 'Openers that work (steal these)' },
      {
        type: 'ol',
        items: [
          'What’s keeping you up tonight?',
          'Tea or coffee? Defend your answer.',
          'If you could live in any city for a year, which one?',
          'What are you supposed to be doing right now instead of this?',
          'What’s the best food from your city that outsiders don’t know about?',
          'What’s the most useless talent you have?',
          'What small thing made you happy this week?',
          'What’s a hill you’re willing to die on?',
        ],
      },
      { type: 'h2', text: 'Listen more than you talk' },
      {
        type: 'p',
        text: 'The best conversationalists are not the ones with the best stories. They are the ones who ask a good follow-up. When someone tells you something, pick one detail and dig in: “Wait, you learned guitar from YouTube? How long did that take?” People love talking to someone who is actually curious.',
      },
      {
        type: 'tip',
        title: 'The 70/30 rule',
        text: 'Aim to listen about 70% of the time in the first few minutes. You will learn more, and the other person will walk away thinking you were great company.',
      },
      { type: 'h2', text: 'Three things that kill a conversation' },
      {
        type: 'ul',
        items: [
          '**Asking for personal details too early.** “What’s your Insta?” in minute one makes most people leave.',
          '**One-word replies.** If you answer “ok” and “haha”, the other person is doing all the work.',
          '**Turning it into an interview.** Share something about yourself after each question, so it feels like a swap, not a survey.',
        ],
      },
      { type: 'h2', text: 'Know when to move on' },
      {
        type: 'p',
        text: 'Not every call will click, and that is fine. A friendly “Nice talking to you, take care!” followed by Next is how random chat is supposed to work. Nobody is owed a long conversation, including you. And when a call does click, tap Add friend before it ends, so you can pick it up again another day.',
      },
      {
        type: 'p',
        text: 'Ready to try one of these? [Start a voice chat](/chat?mode=voice), add an interest or two, and use the first opener on the list.',
      },
    ],
  },
  {
    slug: 'stay-safe-on-random-voice-chat',
    title: 'Staying safe on random voice chat: a practical guide',
    description:
      'Six simple habits that protect you from scams, creeps and sextortion when you talk to strangers online, plus what to do if something goes wrong.',
    date: LAUNCH,
    category: 'Safety',
    motif: 'shield',
    body: [
      {
        type: 'p',
        text: 'Random chat is fun because you never know who is next. That is also why a few habits matter. None of them are complicated, and together they protect you from almost everything that can go wrong.',
      },
      { type: 'h2', text: '1. Keep your personal details private' },
      {
        type: 'p',
        text: 'Your phone number, full name, address, college, workplace and social media handles are worth more than they seem. With two or three of them, a stranger can find a lot about you. On Voxly you are anonymous by default: a random name, no phone number, no email. Keep it that way until you have built real trust, ideally over several conversations as friends.',
      },
      { type: 'h2', text: '2. Be careful with the quick switch' },
      {
        type: 'p',
        text: 'Watch out when someone you just met pushes hard to move to WhatsApp, Telegram or Instagram. Scammers prefer places with no report button and no automatic bans. It is one of the reasons Voxly blocks links and invite codes in random chats.',
      },
      { type: 'h2', text: '3. Never send money, codes or OTPs' },
      {
        type: 'p',
        text: 'No real emergency is solved by a stranger on a voice chat. Never share OTPs, UPI PINs, passwords, gift card codes or crypto, whatever the story is: a hospital bill, a stuck payment, an investment “opportunity”. If money comes up, leave.',
      },
      { type: 'h2', text: '4. Know how sextortion works' },
      {
        type: 'p',
        text: 'Sextortion usually follows the same script. Someone is very flattering, moves you to a video app, records something private, and then threatens to send it to your family or friends unless you pay. It works because victims feel ashamed. It should not, because the crime is entirely theirs.',
      },
      {
        type: 'p',
        text: 'If it happens to you:',
      },
      {
        type: 'ol',
        items: [
          '**Do not pay.** Paying almost never ends it; it marks you as someone who pays.',
          '**Stop replying** and do not negotiate.',
          '**Save evidence:** screenshots of messages, usernames and payment requests.',
          '**Block and report** the account everywhere it exists.',
          '**Report it to the police.** In India, call the cyber crime helpline **1930** or file a complaint at [cybercrime.gov.in](https://cybercrime.gov.in).',
        ],
      },
      { type: 'h2', text: '5. Use the tools, that’s what they’re for' },
      {
        type: 'p',
        text: 'On Voxly, **Next** ends a chat instantly. **Report** ends the chat and also blocks the person, so you will never be matched again. When several different people report the same person within an hour, they are banned automatically: for a day the first time, then a week, then a month. Reporting someone is not dramatic. It protects the next person they talk to.',
      },
      { type: 'h2', text: '6. Trust your gut' },
      {
        type: 'p',
        text: 'If something feels off, it probably is. You do not need a reason to leave a conversation, and you do not owe anyone an explanation. Leave first, think later.',
      },
      {
        type: 'quote',
        text: 'Voxly is strictly for adults. If you are under 18, please close the site; it is not built for you, and accounts reported as under 18 are banned.',
      },
      {
        type: 'p',
        text: 'For the full list of rules and how moderation works, visit our [safety center](/safety).',
      },
    ],
  },
  {
    slug: 'why-voice-beats-text',
    title: 'Why a voice call beats a hundred texts',
    description:
      'We type all day, yet the conversations we remember are spoken. What voice gives you that text and video do not, and when text is still the better choice.',
    date: LAUNCH,
    category: 'Guides',
    motif: 'wave',
    body: [
      {
        type: 'p',
        text: 'We type all day: chats, comments, DMs. And yet the conversations we remember, the late-night ones and the ones that changed our mind, were almost always spoken. That is not nostalgia. There is a reason.',
      },
      { type: 'h2', text: 'You hear what text hides' },
      {
        type: 'p',
        text: 'Text strips out almost everything that makes a person feel real: tone, timing, the laugh halfway through a sentence, the pause before an honest answer. “Haha” can mean anything. An actual laugh cannot.',
      },
      {
        type: 'p',
        text: 'Researchers have tested this. In a 2021 study from the University of Texas at Austin and the University of Chicago, people expected a voice call with a stranger to feel more awkward than typing. It did not. The calls made them feel noticeably more connected, and the awkwardness they feared never showed up.',
      },
      { type: 'h2', text: 'Voice is faster' },
      {
        type: 'p',
        text: 'You can say in thirty seconds what takes five minutes to type, and you can change direction mid-sentence when you notice the other person getting excited about something. Conversations wander in the best way when nobody is waiting for three dots to turn into a message.',
      },
      { type: 'h2', text: 'But not video' },
      {
        type: 'p',
        text: 'Video asks a lot: good lighting, a tidy room, a face you are happy to show a stranger, and plenty of mobile data. Most of us do not want any of that at 1 a.m. Voice keeps the human part and drops the pressure. Nobody knows you are lying in bed in an old T-shirt.',
      },
      { type: 'h2', text: 'Voice is kinder' },
      {
        type: 'p',
        text: 'It is harder to be cruel to someone when you can hear them breathe, hesitate and laugh. Voice reminds both sides that there is a real person on the other end, and conversations tend to be warmer for it.',
      },
      { type: 'h2', text: 'When text is still better' },
      {
        type: 'ul',
        items: [
          'You are somewhere you cannot talk out loud, like a library or a late-night hostel room.',
          'You want to share a photo of what you are describing.',
          'You are nervous and want to warm up first.',
        ],
      },
      {
        type: 'p',
        text: 'That is why Voxly has both. You can start in text chat and, when you are both ready, turn it into a voice call without losing the person you were talking to.',
      },
      {
        type: 'tip',
        title: 'Try it',
        text: 'Next time you are about to send a long message to a friend, call instead. Notice how much faster you get to the good part.',
      },
    ],
  },
  {
    slug: 'practise-spoken-english-with-strangers',
    title: 'Practise spoken English with strangers: a 7-day plan',
    description:
      'Can read and write English but freeze when you speak? A simple week-long plan for building speaking confidence through short, low-pressure voice chats.',
    date: LAUNCH,
    category: 'Language',
    motif: 'globe',
    body: [
      {
        type: 'p',
        text: 'Plenty of us can read and write English comfortably, then freeze the moment we have to speak it in an interview, a call or a class. Another grammar book will not fix that. What fixes it is reps: lots of short, low-stakes conversations where a mistake costs nothing.',
      },
      { type: 'h2', text: 'Why strangers make great practice partners' },
      {
        type: 'p',
        text: 'With friends and family there is history, and the fear of sounding silly in front of people who know you. A stranger does not know you and will not remember your mistakes. If a call goes badly, you press Next and start fresh. That freedom is exactly what makes practice stick.',
      },
      { type: 'h2', text: 'Set Voxly up for practice' },
      {
        type: 'ul',
        items: [
          'Add the interest **english practice**. Voxly matches people with shared interests first, so you will often meet someone with the same goal.',
          'Leave the country filter open if you want to hear different accents.',
          'Tell your partner early: “I’m practising my English, so be patient with me!” Most people are happy to help.',
        ],
      },
      { type: 'h2', text: 'The 7-day plan' },
      {
        type: 'ol',
        items: [
          '**Day 1: Just say hello.** Two calls of about three minutes. Introduce yourself and ask where they are from. That is all.',
          '**Day 2: Describe your day.** Talk about what you did today, step by step. Simple past tense, lots of practice.',
          '**Day 3: Share one opinion.** A movie, a cricket match, a song. Say what you liked and why.',
          '**Day 4: Ask about their world.** What is their city like? What do people eat there? Practise follow-up questions.',
          '**Day 5: Explain something you know well.** Your job, your course, a recipe from home. Explaining is the hardest skill, and the most useful.',
          '**Day 6: Go longer.** Try one call of ten minutes or more without switching to another language.',
          '**Day 7: Make it a habit.** If you enjoyed a call, add that person as a friend and plan another chat next week.',
        ],
      },
      { type: 'h2', text: 'While you talk' },
      {
        type: 'ul',
        items: [
          'Do not translate in your head. Short, simple sentences are better than perfect ones.',
          'It is completely fine to ask, “How do you say… in English?”',
          'Borrow phrases you hear and use them in your next call.',
          'Keep a small note on your phone of words you did not know, and look them up after the call.',
        ],
      },
      {
        type: 'tip',
        title: 'Make it a swap',
        text: 'Plenty of people want to learn Hindi, Tamil, Bengali or another language you speak. Offer ten minutes of your language for ten minutes of theirs. Teaching is great practice too.',
      },
      {
        type: 'p',
        text: 'Seven days will not make you fluent. It will make speaking feel normal, and that is the step most people never get past. [Start your first call](/chat?mode=voice).',
      },
    ],
  },
  {
    slug: 'why-calls-take-a-few-seconds-to-connect',
    title: 'What happens in the few seconds before you hear “hello”',
    description:
      'Behind the scenes of a Voxly call: how matching works, how two phones find a path to each other, and why it sometimes takes a little longer.',
    date: LAUNCH,
    category: 'Behind the scenes',
    motif: 'signal',
    body: [
      {
        type: 'p',
        text: 'You tap Start and, a few seconds later, a stranger says hello. A surprising amount happens in those seconds. Here is the short version, including why a call occasionally takes longer than you would like.',
      },
      { type: 'h2', text: 'Step 1: finding the right person' },
      {
        type: 'p',
        text: 'Our matchmaker looks at everyone who is waiting: voice or text, who they want to talk to, which countries they include or skip, and their interests. People who blocked each other are never matched, and Voxly avoids putting you with the same person again right away.',
      },
      {
        type: 'p',
        text: 'If you added interests, Voxly holds out for a few seconds to find someone who shares one before opening up to everyone. When lots of people are online, you will not notice the wait. Late at night, you might. **Want the fastest possible match? Remove your interests.**',
      },
      { type: 'h2', text: 'Step 2: finding a path between two phones' },
      {
        type: 'p',
        text: 'Voxly uses WebRTC, the same technology behind most browser video calls. Your browser first tries to connect directly to the other person’s browser, which gives the clearest audio with the least delay. To do that, each side learns its own public address with the help of a small helper server, then the two swap notes through Voxly.',
      },
      {
        type: 'p',
        text: 'Some networks do not allow direct connections. Many mobile networks share one public address between thousands of phones, and office or college Wi-Fi often blocks it too. In those cases the call goes through a relay server instead. Either way, the audio stays encrypted from one browser to the other, so not even the relay can listen.',
      },
      { type: 'h2', text: 'Step 3: keeping it alive' },
      {
        type: 'p',
        text: 'Networks blink. You walk into a lift, your Wi-Fi hands over to mobile data, or you refresh the page by accident. Voxly notices quickly, holds your place in the conversation for a short while and reconnects on its own. Even after a refresh you land back in the same call with the same person.',
      },
      { type: 'h2', text: 'Getting the quickest connection' },
      {
        type: 'ul',
        items: [
          'Use an up-to-date browser: Chrome, Safari, Edge, Firefox or Samsung Internet.',
          'Allow the microphone as soon as your browser asks.',
          'On a weak connection, move closer to your Wi-Fi router or switch to mobile data.',
          'Skip the interests if speed matters more than common ground.',
        ],
      },
      {
        type: 'p',
        text: 'Found a bug or a call that would not connect? [Tell us about it](/contact?topic=bug), including your phone and browser. It genuinely helps.',
      },
    ],
  },
]

export function getPost(slug: string): Post | undefined {
  return POSTS.find((p) => p.slug === slug)
}

export function readingMinutes(post: Post): number {
  const text = post.body
    .map((b) => ('text' in b ? b.text : 'items' in b ? b.items.join(' ') : ''))
    .join(' ')
  return Math.max(1, Math.round(text.split(/\s+/).length / 210))
}

export function formatPostDate(iso: string): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
