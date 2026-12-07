# Original spec (verbatim)

> The owner's words from the kickoff session on 2026-12-04. Do not edit; record changes in `decisions.md`.

## Kickoff message

Let's create a new project called Kai which will be a conversational mahjong log reviewer. It would take a tenhou log (you can consult all knowledge in @anyriichi for this) and give you explanations on why a discard was good , but more importantly, why a particular discard might not have been good. Existing mahjong reviewers will give advice on what to do but not why. Currently, humans spend time figuring out exactly why the AI may prefer a certain discard, and since it's a quantitative model, there really may be no explanation per se. Rather than try to replicate the same quantitative scoring, I would like to do qualitative review instead using established theories. For example, a common feedback that I have to give people when I review their log is that they are going back in shanten (readiness) while they are not trying to fold or improve their hand value. I have quite a few threads where I have taken pictures of board situations and shared with people what I think about the decisions. This solution would initially produce a board viewer of bad decisions and allow the user to click through the entire log as viewed by the reviewer and with conversational text based (LLM ok) explanations of the situation. How would you propose to architect this project? I'm thinking that it might be good enough to create a large system prompt and use a frontier model. I do have my own personal reviews of logs that I can submit as training for a newer model though. Let me know how you think we should proceed.

## Answers to the first round of questions

1. New standalone repo - we can connect them as black boxes to each other in the future if desired.
2. Let's aim for hosted from the start, but of course we can test locally to iterate.
3. I'd love to support sanma right away
4. I don't have access to the weights. How does https://github.com/Equim-chan/mjai-reviewer/ work? maybe there's something there we can use
5. I added two html files to this directory linked with images and mahjong soul log ids. I can use the anyriichi debug extension to fetch the raw mahjong soul game capture so you can identify the encoded game state for each screenshot i took.

## Follow-up

a websocket capture of me loading the two logs from the html file discord disucssion threads is in @mahjongsoul-capture-2026-12-04-16-00.json . for the initial version, it can just work with tenhou reply IDs. we'll get mahjong soul working later but this is mainly for data to train the system with

## Positioning (2026-12-04)

Note in design principle that it's understood that this "AI" will be weaker than a quantitative machine learning model. However, its target audience is human learners at a beginner to intermediate level and meant to reinforce the concepts available in resources that those players typically read, such as https://github.com/dainachiba/RiichiBooks , https://natsuai.com/mahjong/digital/ and all the PDFs in @mahjong-books .

## Viewpoints and the danger detector (2026-12-04)

It's ok to keep the book rules. I think the books and people will disagree with each other, and ideally, Kai could offer a variety of even conflicting viewpoints. Tell me a little more about the detector. I'd like to see for example that, on a given draw, what level of danger discarding each tile in the hand has for each person, through the orthodox lens of things like (1) fresh tile / once cut / etc (2) genbutsu to specific players (3) kabe (4) half suji, nakasuji etc.  (5) one chance, double one chance, on each side etc. for number tiles and have the danger levels influence the conversation.

## Delivery (2026-12-04, answers in the question picker)

- Stack: I'd like something that could run locally and output something like https://gh.ekyu.moe/mjai-reviewer-demo.html . If LLM access is needed to summarize the findings, then it could be architected as a locally running MCP.
- Access: If we go with the local MCP option, we don't need this
- Budget: If we go with the local MCP approach, the cost is borne by the runner
- GitHub: Yes, joshk0/kai private

## MCP tools (2026-12-04)

Perhaps the MCP could offer the detectors as individual tools. Other things such as an efficiency checker like available on https://github.com/Euophrys/Riichi-Trainer would also be useful tools

## One analyze tool (2026-12-04)

could we have a single analyze tool that unifies the principles and shows all the detectors triggered by the player's decision? remember that the goal is not to tell you "what to do", it's to analyze "what you've already done"

## Modular principles (2026-12-04)

Are the principles modular? Could a user say, I only want book theories and not from the creator of the tool; or, import principles from a different human who generates a set of principles based on their own play?

## Packs (2026-12-04)

Q-011: The pack should be called "Josh".  Q-012: yes, an existing one, that's easy for an agent to write while analyzing corpus from a new book or player's personal review of situations.

## Board in the agent (2026-12-04)

Is there a way to render the board state within the agent? Since we've now accepted that this will be a tool to be used within an LLM. Using native elements that could work with chatgpt, claude or gemini (if possible)

## Transport (2026-12-04)

Yes, start with 3 and plan for 2
