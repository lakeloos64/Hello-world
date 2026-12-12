# -*- coding: utf-8 -*-
"""The Count of Monte Cristo: an illustrated film walkthrough.

This file is the single source of truth for the film:
  - every narrated / spoken line (who says it, what is said)
  - every shot (which scene renders it, its parameters, timing pads)
  - sound effects and ambience per shot
  - the music cue sheet (by shot ranges)

Timing is driven by the voice recordings: build/timeline.json is computed
from these definitions plus the generated audio durations (see tools/build_timeline.py).
Quotations marked as quotes come from the public-domain 1846 English translation.
"""

# who -> (kokoro voice, speed)
VOICES = {
    "N":          ("af_heart",   0.96),   # narrator
    "EDMOND":     ("am_michael", 0.95),
    "COUNT":      ("bm_george",  0.88),
    "FARIA":      ("bm_fable",   0.88),
    "MERCEDES":   ("bf_emma",    0.92),
    "FERNAND":    ("am_fenrir",  0.95),
    "DANGLARS":   ("am_puck",    0.93),
    "VILLEFORT":  ("bm_daniel",  0.92),
    "OFFICER":    ("am_eric",    0.98),
    "GENDARME":   ("am_echo",    0.98),
    "DIGGER1":    ("bm_lewis",   0.95),
    "DIGGER2":    ("am_eric",    0.95),
    "HAYDEE":     ("bf_isabella", 0.92),
    "ALBERT":     ("am_liam",    0.95),
    "JUDGE":      ("bm_lewis",   0.92),
    "BENEDETTO":  ("am_echo",    0.95),
    "BANDIT":     ("am_santa",   0.95),
    "MAXIMILIEN": ("am_eric",    0.93),
    "VALENTINE":  ("af_nicole",  0.92),
}

SPEAKER_LABEL = {
    "EDMOND": "Edmond", "COUNT": "The Count", "FARIA": "Faria", "MERCEDES": "Mercédès",
    "FERNAND": "Fernand", "DANGLARS": "Danglars", "VILLEFORT": "Villefort",
    "OFFICER": "Officer", "GENDARME": "Guard", "DIGGER1": "Gravedigger",
    "DIGGER2": "Gravedigger", "DIGGER1+DIGGER2": "Gravediggers", "HAYDEE": "Haydée",
    "ALBERT": "Albert", "JUDGE": "Judge", "BENEDETTO": "Benedetto", "BANDIT": "Bandit",
    "MAXIMILIEN": "Maximilien", "VALENTINE": "Valentine",
}


def L(who, text, id=None, gap=None, at=None, sub=None, vol=0.0, speed=None):
    """A spoken line. gap = silence before it (default chosen by builder);
    at = absolute offset from shot start (overrides gap)."""
    return dict(who=who, text=text, id=id, gap=gap, at=at, sub=sub, vol=vol, speed=speed)


def N(text, **kw):
    return L("N", text, **kw)


SHOTS = []


def shot(id, scene, lines=(), pre=0.9, post=0.9, min_dur=0.0, xin=0.8, trans="dissolve",
         sfx=(), lb=False, **params):
    """lb = letterbox (cinematic story mode). trans: dissolve | cut | black | white."""
    SHOTS.append(dict(id=id, scene=scene, lines=list(lines), pre=pre, post=post,
                      min_dur=min_dur, xin=xin, trans=trans, sfx=list(sfx), lb=lb,
                      params=params))


# ---------------------------------------------------------------- COLD OPEN
shot("open_sea", "seaFortress", pre=3.0, post=1.0, xin=0, trans="black",
     tod="night", push=[1.0, 1.18],
     lines=[
         N("About a mile off the coast of Marseille, a stone fortress stands on a bare rock in the sea. It's called the Château d'If."),
         N("In 1815 it was a prison for enemies of the state. Some of the men inside had never had a trial. Some had simply been forgotten.", gap=0.8),
     ],
     sfx=[("amb_sea_night", "*", -3), ("amb_wind", "*", -14)])

shot("open_tally", "wallTally", pre=0.6, post=0.6,
     lines=[N("One prisoner spent fourteen years there, for a crime he didn't commit.")],
     sfx=[("amb_dungeon", "*", -4), ("scratch_stone", 0.4, -10), ("scratch_stone", 2.6, -12)])

shot("open_tease", "teaser", pre=0.5, post=1.6, xin=0.3,
     lines=[N("He escaped. He found a fortune. And then he went looking for the men who had put him there.")],
     sfx=[("whoosh", 0.2, -8), ("splash_big", "line:0+0.9", -12), ("gems_sparkle", "line:0+2.4", -10),
          ("low_drone_hit", "line:0+4.2", -6)])

shot("title", "titleCard", pre=0, post=0, min_dur=11.0, xin=0.2, trans="white",
     title="The Count of Monte Cristo", author="Alexandre Dumas", year="1844",
     sfx=[("impact_boom", 0.05, -3)])

shot("intro_paper", "newspaper", pre=0.8, post=1.0,
     lines=[
         N("Alexandre Dumas published this story in a Paris newspaper, a few chapters at a time, between 1844 and 1846. Readers couldn't get enough of it, and it became one of the most popular novels ever written."),
         N("Complete, it runs to well over a thousand pages. This film walks you through all of it, from the first page to the last.", gap=0.7),
     ],
     sfx=[("page_turn", 1.0, -12), ("paper_rustle", 6.0, -14), ("page_turn", "line:1", -12)])

shot("contents", "contents", pre=0.3, post=0.6, min_dur=9.5,
     parts=[["Part One", "The Betrayal"], ["Part Two", "Fourteen Years"], ["Part Three", "The Treasure"],
            ["Part Four", "The Count"], ["Part Five", "The Reckoning"], ["Part Six", "Wait and Hope"]])

# ---------------------------------------------------------------- PART ONE
shot("p1_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part One", name="The Betrayal", sub="Marseille, 1815", motif="ship",
     sfx=[("whoosh_deep", 0.2, -10)])

shot("harbor_arrival", "harbor", pre=1.5, post=1.0, tod="sunrise", ship="arrive",
     label=["Marseille", "24 February 1815"],
     lines=[
         N("On the 24th of February, 1815, a merchant ship called the Pharaon sails into the harbor of Marseille."),
         N("On deck is the first mate, Edmond Dantès. He's nineteen years old.", gap=0.7),
         N("The ship's captain died of a fever on the voyage home, so Edmond has brought the ship in himself.", gap=0.6),
     ],
     sfx=[("amb_harbor", "*", -6), ("gull", 1.0, -14), ("ship_bell", "line:1", -16), ("gull", "line:2+1", -16)])

shot("elba_map", "map", pre=0.6, post=0.8, route="elba",
     lines=[
         N("Before he died, the captain gave Edmond one last order: stop at the island of Elba, and deliver a package there."),
         N("Elba is where Napoleon Bonaparte is living in exile. Edmond does as he was told, and on Elba he is handed a letter to carry to a man in Paris.", gap=0.6, id="napoleon"),
         N("He doesn't think much about it. That letter is going to cost him fourteen years of his life.", gap=0.7, id="cost"),
     ],
     sfx=[("amb_sea_calm", "*", -14), ("paper_rustle", "line:napoleon+5.0", -12), ("low_drone_hit", "line:cost+2.2", -10)])

shot("cards_family", "cards", pre=0.4, post=0.8, mood="warm",
     cards=[["morrel", "Monsieur Morrel", "Owner of the Pharaon"],
            ["father", "Louis Dantès", "Edmond's father"],
            ["mercedes", "Mercédès", "Edmond's fiancée"]],
     lines=[
         N("Everything is going his way. The ship's owner, Monsieur Morrel, plans to make him captain."),
         N("He has come home with money for his elderly father.", gap=0.5),
         N("And he is about to marry Mercédès, a young woman from the Catalan fishing village just outside the city.", gap=0.5),
     ])

shot("cards_rivals", "cards", pre=0.4, post=0.9, mood="dark",
     cards=[["danglars", "Danglars", "The ship's accountant"],
            ["fernand", "Fernand Mondego", "Mercédès's cousin"],
            ["caderousse", "Caderousse", "A neighbor"]],
     lines=[
         N("But three men resent his luck.", id="intro"),
         N("Danglars, the ship's accountant, wanted to be captain himself.", gap=0.7),
         N("Fernand Mondego, Mercédès's cousin, is in love with her. She has turned him down.", gap=0.5),
         N("And Caderousse, a neighbor, envies anyone who has more than he does. He drinks, he watches, and he keeps his mouth shut.", gap=0.5),
     ],
     sfx=[("low_drone_hit", "line:intro", -12)])

shot("letter_write", "tavernLetter", pre=0.8, post=0.6, phase="write",
     lines=[
         N("The three of them meet at a harbor inn called La Réserve. Danglars has an idea. He picks up a pen with his left hand, so that no one will know his writing, and writes an anonymous letter.", id="idea"),
         L("DANGLARS", "The Crown Prosecutor is informed, by a friend of the throne, that one Edmond Dantès, mate of the ship Pharaon, has been entrusted by the usurper with a letter for the Bonapartist committee in Paris. Proof of this crime will be found on arresting him.", id="read", gap=0.6, vol=-1.5),
         N("The usurper means Napoleon. In 1815, an accusation like this one can ruin a man.", gap=0.7),
     ],
     sfx=[("amb_tavern", "*", -16), ("pen_scratch", "line:read", -10, 14.0)])

shot("letter_crumple", "tavernLetter", pre=0.3, post=1.0, xin=0.4, phase="crumple",
     lines=[
         N("Then Danglars crumples it up and tosses it into a corner, as if it were only a joke.", id="toss"),
         N("Fernand picks it up. And Fernand mails it.", gap=0.9, id="pick"),
     ],
     sfx=[("amb_tavern", "*", -18), ("paper_rustle", "line:toss+1.6", -8), ("paper_rustle", "line:pick+0.5", -10),
          ("low_drone_hit", "line:pick+2.0", -9)])

# --- ANIMATED: the betrothal feast and the arrest
shot("feast_room", "feast", lb=True, pre=1.2, post=0.2, xin=1.0, phase="feast",
     label=["La Réserve", "The betrothal feast"],
     lines=[
         N("On the day of the wedding, friends crowd the upstairs room at La Réserve for the betrothal feast. In about an hour, Edmond and Mercédès are due at the town hall."),
         L("EDMOND", "Do you know, I'm almost afraid. Nobody is this happy for long.", gap=0.9, id="afraid"),
         L("MERCEDES", "Then we'll be the first.", gap=0.5, id="first"),
     ],
     sfx=[("amb_tavern", "*", -9), ("glass_clink", 2.5, -12), ("glass_clink", "line:first+1.4", -10)])

shot("feast_arrest", "feast", lb=True, pre=0.4, post=0.4, xin=0, trans="cut", phase="arrest",
     lines=[
         L("OFFICER", "In the name of the law! Which of you is Edmond Dantès?", at=3.2, id="law"),
         L("EDMOND", "I am. What do you want with me?", gap=0.5, id="iam"),
         L("OFFICER", "Edmond Dantès, I arrest you.", gap=0.4, id="arrest"),
         L("MERCEDES", "Edmond!", gap=0.3, id="cry"),
         L("EDMOND", "Don't be afraid. It's a mistake, that's all. I'll be back before the wedding.", gap=0.6, id="back"),
     ],
     sfx=[("amb_tavern", 0.0, -11, 0.9), ("door_knock_heavy", 0.6, -2), ("march_soldiers", "line:law-0.6", -9),
          ("crowd_gasp", "line:arrest+0.2", -10), ("chains_rattle", "line:back+0.5", -14)])

shot("feast_after", "feast", lb=True, pre=0.3, post=1.2, xin=0.6, phase="after",
     lines=[
         N("He is marched out in front of everyone. Danglars says nothing. Fernand has gone pale. Caderousse understands exactly what has happened, and keeps quiet."),
     ],
     sfx=[("march_soldiers", 0.0, -16)])

shot("villefort_card", "cards", pre=0.4, post=0.6, mood="cold",
     cards=[["villefort", "Gérard de Villefort", "Deputy crown prosecutor"]],
     lines=[
         N("The case goes to Gérard de Villefort, the deputy crown prosecutor of Marseille. He is young and ambitious, and he has just been called away from his own engagement party."),
     ],
     sfx=[("amb_clock_room", "*", -18)])

shot("interrogation", "office", pre=0.6, post=0.5, phase="question",
     lines=[
         N("He questions Edmond, and quickly sees that the young sailor is honest. He's ready to let him go. There's only the matter of the letter."),
         L("VILLEFORT", "Who is the letter addressed to?", gap=0.8, id="who"),
         L("EDMOND", "To a Monsieur Noirtier. Rue Coq-Héron, number thirteen, Paris.", gap=0.5, id="noirtier"),
         N("Villefort turns white. Noirtier is his father, a committed supporter of Napoleon. If this letter is ever read in court, Villefort's career is over.", gap=0.9, id="white"),
         L("VILLEFORT", "Have you shown this letter to anyone?", gap=0.7, id="shown"),
         L("EDMOND", "To no one. I swear it.", gap=0.4),
     ],
     sfx=[("amb_clock_room", "*", -15), ("low_drone_hit", "line:white", -10)])

shot("burn", "burnLetter", pre=0.5, post=1.6, xin=0.5,
     lines=[N("So Villefort burns it, right in front of him, and promises that he'll be free very soon.", at=1.2)],
     sfx=[("fire_ignite", 0.6, -6), ("amb_fire", 1.0, -14, 9.0)])

shot("boat_night", "boatNight", lb=True, pre=0.8, post=0.6, xin=1.0,
     lines=[
         N("That night, Edmond is put into a boat with four armed guards, and rowed out across the bay."),
         L("EDMOND", "The Château d'If? Why are we going there? I haven't even had a trial!", gap=1.0, id="if"),
         L("GENDARME", "Orders. That's all I know.", gap=0.5),
     ],
     sfx=[("amb_sea_night", "*", -6), ("amb_wind", "*", -16)])

shot("gate", "gate", pre=0.4, post=1.3, xin=0.6,
     lines=[N("The gates close behind him.", at=0.8)],
     sfx=[("footsteps_stone", 0.0, -12), ("door_slam_iron", 2.6, -2), ("key_lock", 4.6, -9)])

shot("register", "register", pre=0.6, post=1.0,
     lines=[
         N("A few days later, Napoleon really does escape from Elba, and France is thrown into chaos. A sailor in a cell is easy to forget. Villefort makes sure of it."),
         N("In Edmond's file, he writes that the prisoner is a dangerous supporter of Napoleon, to be kept under the closest watch.", gap=0.6, id="file"),
     ],
     sfx=[("pen_scratch", "line:file", -12, 5.0), ("book_close", "end-0.8", -10)])

# ---------------------------------------------------------------- PART TWO
shot("p2_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part Two", name="Fourteen Years", sub="The Château d'If", motif="bars",
     sfx=[("whoosh_deep", 0.2, -10), ("amb_dungeon", "*", -10)])

shot("cell_alone", "dungeon", pre=1.0, post=0.6, phase="alone",
     lines=[
         N("Edmond Dantès is now prisoner number thirty-four."),
         N("At first he is sure it's all a mistake. He asks for a trial. He begs. He rages. He prays.", gap=0.8),
     ],
     sfx=[("amb_dungeon", "*", -4), ("drip", 2.0, -16)])

shot("cell_years", "dungeon", pre=0.4, post=0.8, phase="years",
     lines=[
         N("Nobody answers. The years go by, with no news from the outside world, and no way of knowing whether anyone even remembers he's alive."),
         N("In the end, he decides to die. He stops eating.", gap=0.9, id="die"),
     ],
     sfx=[("amb_dungeon", "*", -4), ("amb_heartbeat", "line:die", -16, 6.0)])

shot("scratching", "dungeon", pre=0.6, post=0.8, phase="scratch",
     lines=[
         N("Then one night, lying in the dark, he hears something. A scratching sound, coming from inside the wall.", id="hear"),
         N("Somebody is digging. Edmond starts eating again, and starts digging toward the sound.", gap=1.2, id="dig"),
     ],
     sfx=[("amb_dungeon", "*", -5), ("scratch_stone", "line:hear+3.0", -8), ("scratch_stone", "line:hear+5.6", -9),
          ("scratch_stone", "line:dig+2.5", -7), ("scratch_stone", "line:dig+5.0", -7)])

shot("faria_emerges", "dungeon", lb=True, pre=0.6, post=0.8, xin=0.6, phase="emerge",
     lines=[
         L("FARIA", "Ah. This is not where I meant to come out.", at=4.6, id="ah"),
         L("EDMOND", "Who are you?", gap=0.6),
         L("FARIA", "Abbé Faria. Prisoner number twenty-seven. I have spent years digging toward the outer wall, and it seems I got my measurements wrong.", gap=0.6, id="who"),
     ],
     sfx=[("amb_dungeon", "*", -6), ("scratch_stone", 0.2, -7), ("stone_slide", 1.6, -4)])

shot("faria_card", "cards", pre=0.4, post=0.6, mood="lamp",
     cards=[["faria", "Abbé Faria", "Prisoner, priest, scholar"]],
     lines=[
         N("Faria is an Italian priest and scholar, locked up for his politics. The guards think he's mad, because he keeps offering them a hidden fortune in exchange for his freedom."),
         N("He isn't mad. He's the most brilliant man Edmond has ever met.", gap=0.7),
     ],
     sfx=[("amb_dungeon", "*", -10)])

shot("lessons", "lessons", pre=0.5, post=0.8,
     lines=[
         N("Faria becomes his teacher. With no books, he teaches from memory: languages, history, mathematics, science, philosophy. He writes on strips of linen torn from his shirts, with a pen made from a fish bone."),
         N("Year by year, the young sailor becomes a deeply educated man.", gap=0.7),
     ],
     sfx=[("amb_dungeon", "*", -12), ("page_turn", 3.0, -16)])

shot("deduction", "web", pre=0.5, post=0.8, phase="faria",
     lines=[
         N("One day, Edmond tells Faria his whole story. Faria asks him one question."),
         L("FARIA", "If you had disappeared, who would have gained by it?", gap=0.6, id="q"),
         N("Together, they work it out. Danglars wanted his ship. Fernand wanted his bride. Caderousse saw everything, and kept quiet. And Villefort, the prosecutor who seemed so kind, buried him alive to protect his own father.", gap=0.9, id="work"),
         L("FARIA", "I am sorry I helped you see it.", gap=0.9, id="sorry"),
         L("EDMOND", "Don't be. Now I know who did this to me.", gap=0.5, id="know"),
     ],
     sfx=[("amb_dungeon", "*", -12), ("low_drone_hit", "line:know+2.4", -10)])

shot("spada", "spadaLetter", pre=0.6, post=0.8,
     lines=[
         N("Faria has one more secret. Years before his arrest, he worked for the last member of an old Roman family, the Spadas."),
         N("In one of the family's books he found a scrap of old paper. When he held it near a flame, faded writing appeared. It was a letter from Cardinal Spada, dated 1498, telling his heir where the family fortune was hidden.", gap=0.6, id="flame"),
         L("FARIA", "It is on the island of Monte Cristo. Gold, jewels, nearly two million Roman crowns. And it is yours.", gap=0.8, id="yours"),
     ],
     sfx=[("amb_dungeon", "*", -14), ("fire_ignite", "line:flame+2.4", -12), ("magic_shimmer", "line:yours+3.0", -10)])

shot("faria_death", "dungeon", pre=0.6, post=0.6, phase="death",
     lines=[
         N("Faria is too sick to go himself. He suffers from attacks that leave him paralyzed, and he knows the third one will kill him."),
         N("It comes in the night. Edmond gives him his medicine, and waits. This time, it doesn't work.", gap=0.9),
         N("In the morning the guards find the body. They sew it into a sack, to be buried that night.", gap=1.0, id="sack"),
         L("EDMOND", "Since none but the dead pass freely from this dungeon, let me take the place of the dead!", gap=1.1, id="vow"),
     ],
     sfx=[("amb_dungeon", "*", -6), ("amb_heartbeat", "line:vow", -12, 5.0)])

# --- ANIMATED: the escape
shot("esc_swap", "escape", lb=True, pre=0.6, post=0.5, xin=0.8, phase="swap",
     lines=[
         N("He cuts open the sack, carries Faria's body back through the tunnel, and lays it in his own bed, face to the wall, as if asleep."),
         N("Then he climbs into the sack himself, and sews it shut from inside.", gap=0.8, id="sew"),
     ],
     sfx=[("amb_dungeon", "*", -6), ("knife_rip", 1.0, -12), ("sack_drag", 3.2, -10), ("sack_drag", 6.5, -12)])

shot("esc_dark", "escape", lb=True, pre=1.6, post=0.8, xin=0.3, phase="dark",
     lines=[N("He has Faria's knife. If they find him out, he'll fight. If they bury him, he'll dig his way out.")],
     sfx=[("amb_heartbeat", "*", -6), ("footsteps_stone", "end-4.5", -10), ("key_lock", "end-2.2", -12)])

shot("esc_carry", "escape", lb=True, pre=1.6, post=0.8, xin=0.8, phase="carry",
     lines=[
         L("DIGGER1", "He's heavy, for such a thin old man.", id="heavy"),
         L("DIGGER2", "They say every year adds half a pound to the bones.", gap=0.6),
         N("Edmond feels them tie something heavy to his feet.", gap=1.2, id="tie"),
     ],
     sfx=[("amb_wind", "*", -6), ("amb_sea_night", "*", -10), ("footsteps_stone", 0.2, -14),
          ("chains_rattle", "line:tie+1.8", -10), ("heartbeat_fast", "line:tie+2.6", -10)])

shot("esc_throw", "escape", lb=True, pre=0.8, post=0.15, xin=0.3, phase="throw",
     lines=[
         L("DIGGER1", "One!", id="one"),
         L("DIGGER2", "Two!", gap=0.9, id="two"),
         L("DIGGER1+DIGGER2", "Three!", gap=0.9, id="three"),
     ],
     sfx=[("amb_wind", "*", -5), ("amb_sea_night", "*", -8), ("wind_gust", "line:three", -6)])

shot("esc_fall", "escape", lb=True, pre=0, post=0, min_dur=4.6, xin=0, trans="cut", phase="fall",
     sfx=[("whoosh_deep", 0.0, -4), ("amb_wind", "*", -4), ("splash_big", 4.3, 0)])

shot("esc_quote", "quoteCard", pre=0.8, post=1.6, xin=0, trans="cut",
     quote="The sea is the cemetery of the Château d'If.", cite="Chapter 20", dark=True,
     lines=[N("The sea is the cemetery of the Château d'If.", at=1.1)],
     sfx=[("amb_underwater", "*", -8), ("bubbles", 0.0, -10)])

shot("esc_underwater", "escape", lb=True, pre=1.0, post=0.4, xin=0.6, trans="black", phase="underwater",
     lines=[
         N("But Edmond is still alive. Tied to his feet is a thirty-six pound cannonball, dragging him down.", id="alive"),
         N("He still has the knife.", gap=1.4, id="knife"),
     ],
     min_dur=15.0,
     sfx=[("amb_underwater", "*", -4), ("bubbles", 0.5, -8), ("knife_rip", "line:knife+1.6", -6),
          ("bubbles", "line:knife+2.2", -8), ("knife_rip", "line:knife+3.4", -8)])

shot("esc_storm", "escape", lb=True, pre=0.3, post=0.8, xin=0.3, trans="white", phase="storm",
     lines=[
         N("He fights his way up, and breaks the surface in the middle of a storm. Behind him is the fortress. Ahead of him is the open sea.", at=1.4),
         N("He swims for his life.", gap=0.8),
     ],
     sfx=[("surface_splash", 0.0, -4), ("amb_storm_sea", "*", -3), ("thunder_close", 1.0, -2),
          ("thunder_far", "line:0+6.0", -8)])

shot("esc_dawn", "escape", lb=True, pre=1.0, post=0.8, xin=1.2, phase="dawn",
     label=["Off Marseille", "28 February 1829"],
     lines=[
         N("By dawn, he has reached a bare rock of an island. A small boat passes close by. It belongs to smugglers, and they pull him out of the water."),
         N("As they sail away, a cannon fires from the fortress. The escape has been discovered. The smugglers decide not to ask any questions.", gap=0.8, id="cannon"),
     ],
     sfx=[("amb_sea_calm", "*", -6), ("gull", 2.0, -16), ("cannon_far", "line:cannon+1.4", -4), ("sail_flap", "line:0+5", -14)])

shot("mirror", "mirror", pre=0.6, post=1.0,
     lines=[
         N("Later, in port, he gets a shave, and sees his own face for the first time in fourteen years. He went into the Château d'If at nineteen. He comes out at thirty-three."),
         N("He barely recognizes himself.", gap=0.9),
     ],
     sfx=[("amb_harbor", "*", -18)])

# ---------------------------------------------------------------- PART THREE
shot("p3_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part Three", name="The Treasure", sub="Monte Cristo, 1829", motif="chest",
     sfx=[("whoosh_deep", 0.2, -10)])

shot("smugglers_map", "map", pre=0.6, post=0.8, route="montecristo",
     lines=[
         N("Edmond tells the smugglers he is a shipwrecked sailor, and he joins their crew. He waits. Months later, they stop at a deserted island to meet another ship. It's the island of Monte Cristo."),
     ],
     sfx=[("amb_sea_calm", "*", -12)])

shot("island", "island", pre=0.6, post=0.8,
     lines=[
         N("Edmond pretends to fall and hurt himself badly, and asks them to leave him behind to rest. They promise to come back for him in a few days."),
     ],
     sfx=[("amb_cicadas", "*", -8), ("amb_sea_calm", "*", -10), ("sail_flap", 5.0, -14)])

# --- ANIMATED: the treasure
shot("treasure_rock", "treasure", lb=True, pre=0.6, post=0.6, phase="rock",
     lines=[
         N("Following the cardinal's clues, he finds a huge boulder wedged into the hillside. He packs it with gunpowder, lights the fuse, and pries the rock loose with a branch.", id="rock"),
         N("Underneath is a flat stone with an iron ring, and below it, steps going down into the dark.", gap=3.6, id="steps"),
     ],
     sfx=[("amb_cicadas", "*", -10), ("rock_explosion", "line:steps-3.3", -2), ("rock_roll", "line:steps-1.8", -6),
          ("stone_slide", "line:steps+2.2", -8)])

shot("treasure_cave", "treasure", lb=True, pre=0.8, post=0.6, xin=0.8, phase="cave",
     lines=[
         N("Inside the cave, he breaks through a hidden wall into a second chamber. In the farthest corner, his pickaxe strikes wood, and then iron.", id="pick"),
         N("It's an old chest. In the first compartment are gold coins. In the second, bars of gold. In the third, diamonds, pearls, and rubies, which, as they fell on one another, sounded like hail against glass.", gap=2.2, id="chest"),
         N("The prisoner who had nothing is now one of the richest men in the world.", gap=1.4, id="rich"),
     ],
     sfx=[("amb_cave", "*", -6), ("pickaxe_stone", "line:pick+2.0", -6), ("pickaxe_stone", "line:pick+6.2", -6),
          ("chest_creak_open", "line:chest-1.8", -6), ("coins_cascade", "line:chest+3.2", -6),
          ("gems_sparkle", "line:chest+8.6", -6), ("coins_cascade", "line:chest+10.5", -9),
          ("magic_shimmer", "line:rich", -8)])

shot("marseille_grey", "harbor", pre=0.6, post=0.6, tod="grey", ship="none",
     lines=[
         N("He sells some of the jewels, buys a ship of his own, and goes back to Marseille to find out what happened to everyone while he was gone."),
     ],
     sfx=[("amb_harbor", "*", -9), ("amb_rain", "*", -16)])

shot("losses", "losses", pre=0.4, post=0.9,
     lines=[
         N("His father is dead. He died of hunger, a year after Edmond's arrest.", id="father"),
         N("Mercédès waited for Edmond for a year and a half. Then she married Fernand, and the two of them left Marseille.", gap=1.0, id="mercedes"),
         N("And Monsieur Morrel, the only man who tried to get him released, is close to bankruptcy.", gap=0.8, id="morrel"),
     ],
     sfx=[("amb_rain", "*", -14)])

shot("busoni", "busoni", pre=0.6, post=0.8,
     lines=[
         N("To learn the whole truth, Edmond disguises himself as a priest, the Abbé Busoni, and visits Caderousse, who now runs a shabby roadside inn near the Pont du Gard."),
         N("He tells Caderousse that a prisoner named Edmond Dantès left a diamond to be shared among his friends. Greedy for it, Caderousse tells him everything: the letter, the lies, the silence.", gap=0.7, id="diamond"),
         N("Edmond leaves him the diamond. It will bring Caderousse nothing but trouble.", gap=0.8),
     ],
     sfx=[("amb_cicadas", "*", -16), ("horse_carriage", 1.0, -16), ("gems_sparkle", "line:diamond+2.0", -12)])

shot("morrel_clock", "morrelOffice", pre=0.6, post=0.6,
     lines=[
         N("Morrel owes more money than he can ever pay. The bills fall due on the fifth of September, at eleven in the morning, and he has decided that if he can't pay, he will shoot himself.", id="owes"),
         N("As the clock strikes eleven, his daughter bursts in with a red silk purse. Inside are his debts, all marked as paid, and a diamond for her dowry. The note is signed: Sinbad the Sailor.", gap=1.4, id="purse"),
     ],
     sfx=[("amb_clock_room", "*", -8), ("clock_chime", "line:purse-1.0", -8, 3.0), ("paper_rustle", "line:purse+5.0", -12)])

shot("new_pharaon", "harbor", pre=0.6, post=0.6, tod="day", ship="pharaon",
     lines=[
         N("Then a shout goes up from the harbor. A ship is sailing in: an exact copy of the old Pharaon, loaded with cargo."),
         N("On the quay, a stranger watches Morrel weep with joy. Then he turns away.", gap=0.8, id="stranger"),
     ],
     sfx=[("amb_harbor", "*", -8), ("amb_crowd_outdoor", "*", -14), ("church_bells", 0.5, -14), ("gull", 4.0, -14)])

shot("farewell_quote", "quoteCard", pre=0.6, post=1.2, xin=1.0,
     quote="Farewell kindness, humanity, and gratitude! I have been heaven's substitute to recompense the good. Now the god of vengeance yields to me his power to punish the wicked!",
     cite="Chapter 30", speaker="count",
     lines=[L("COUNT", "Farewell, kindness, humanity, and gratitude. I have been heaven's substitute, to reward the good. Now the god of vengeance yields to me his power, to punish the wicked.", at=0.8)],
     sfx=[("amb_sea_night", "*", -16), ("low_drone_hit", 0.4, -10)])

# ---------------------------------------------------------------- PART FOUR
shot("p4_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part Four", name="The Count", sub="Rome and Paris, 1838", motif="hat",
     sfx=[("whoosh_deep", 0.2, -10)])

shot("count_study", "study", pre=0.8, post=0.6,
     lines=[
         N("Nine years go by. Edmond Dantès vanishes, and in his place there is the Count of Monte Cristo: a man with a title, a private island, and more money than anyone can count."),
         N("He has spent those years preparing, and he has found his enemies. All three are now in Paris, and all three have done very well.", gap=0.8, id="found"),
     ],
     sfx=[("amb_fire", "*", -16), ("amb_clock_room", "*", -20)])

shot("enemies_now", "cards", pre=0.4, post=0.8, mood="dark",
     cards=[["fernand_old", "Fernand", "Count de Morcerf, general and peer of France"],
            ["danglars_old", "Danglars", "Baron, and one of the richest bankers in France"],
            ["villefort_old", "Villefort", "Crown prosecutor of Paris"]],
     lines=[
         N("Fernand is now the Count de Morcerf, a general and a peer of France."),
         N("Danglars is a baron, and one of the richest bankers in the country.", gap=0.5),
         N("And Villefort is the crown prosecutor of Paris.", gap=0.5),
         N("Mercédès is Fernand's wife. They have a son, Albert.", gap=0.8, id="albert"),
     ])

shot("rome", "rome", pre=0.6, post=0.6, label=["Rome", "Carnival, 1838"],
     lines=[
         N("The Count makes his first move in Rome, at carnival time. Albert de Morcerf is there on holiday, and the Count makes sure they meet."),
     ],
     sfx=[("amb_crowd_outdoor", "*", -8), ("church_bells", 2.0, -18)])

shot("catacombs", "catacombs", pre=0.6, post=0.6,
     lines=[
         N("When bandits kidnap Albert and demand a ransom, the Count walks into their hideout in the catacombs, alone, and walks out with Albert. The bandit chief, Luigi Vampa, has his own reasons for obeying the Count."),
         N("Albert is grateful. He invites his rescuer to Paris, and promises to introduce him to everyone. That is exactly what the Count wanted.", gap=0.8, id="invite"),
         L("COUNT", "I will be at your house on the twenty-first of May, at half past ten in the morning.", gap=0.8, id="date"),
     ],
     sfx=[("amb_cave", "*", -8), ("footsteps_stone", 3.0, -14)])

shot("paris", "paris", pre=0.8, post=0.6, label=["Paris", "21 May 1838"],
     lines=[
         N("On the twenty-first of May, as the clock strikes half past ten, the Count of Monte Cristo walks through Albert's door.", id="door"),
         N("Paris has never seen anyone like him: pale, polite, very rich, and very strange. Within weeks, he is the most talked-about man in the city.", gap=0.8, id="talk"),
     ],
     sfx=[("amb_city_paris", "*", -8), ("clock_chime", "line:door+3.2", -8), ("horse_carriage", 1.0, -14)])

shot("recognition", "recognition", lb=True, pre=1.0, post=1.2,
     lines=[
         N("Albert takes him home to meet his parents. Mercédès looks at the Count for a long moment."),
         N("She knows him at once. She says nothing.", gap=1.6, id="knows"),
     ],
     sfx=[("amb_clock_room", "*", -20), ("heartbeat_fast", "line:knows-1.2", -16)])

shot("method", "web", pre=0.5, post=0.8, phase="secrets",
     lines=[
         N("The Count doesn't plan to kill anyone. His plan is slower, and crueler. Each of these men has buried a secret. The Count is going to dig each one up, and let it destroy the man who buried it."),
         L("COUNT", "I wish to be Providence myself, for I feel that the most beautiful, noblest, most sublime thing in the world, is to recompense and punish.", gap=1.0, id="prov"),
     ],
     sfx=[("low_drone_hit", "line:prov", -12)])

# ---------------------------------------------------------------- PART FIVE
shot("p5_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part Five", name="The Reckoning", sub="Paris, 1838", motif="scales",
     sfx=[("whoosh_deep", 0.2, -10)])

shot("telegraph", "telegraph", pre=0.6, post=0.6,
     lines=[
         N("First, the banker. Danglars loves one thing, his money, so that's where the Count strikes."),
         N("In those days, urgent news crossed France by semaphore telegraph: towers on hilltops, passing signals from one to the next. The Count bribes an operator to send a false report about Spain.", gap=0.8, id="sema"),
         N("Danglars believes it, and sells his Spanish bonds. The next day the report is denied. He loses heavily, and the losses keep coming.", gap=0.8, id="loss"),
     ],
     sfx=[("amb_wind", "*", -16), ("telegraph_clack", "line:sema+4.0", -8), ("telegraph_clack", "line:sema+8.0", -9),
          ("coins_cascade", "line:loss+5.0", -12)])

shot("haydee", "cards", pre=0.4, post=0.6, mood="eastern",
     cards=[["haydee", "Haydée", "The Count's ward"]],
     lines=[
         N("Next, Fernand. Living in the Count's house is a young Greek woman named Haydée. The Count bought her freedom when she was a girl."),
     ])

shot("janina", "janina", pre=0.4, post=1.0,
     lines=[
         N("Her father was Ali Pasha, the ruler of Janina, in Greece. Years ago, a French officer in his service betrayed him to the Turks, handed over his fortress, and sold the pasha's wife and daughter as slaves."),
         N("The officer's name was Fernand.", gap=1.1, id="name"),
     ],
     sfx=[("amb_fire", "*", -12), ("amb_wind", "*", -18), ("low_drone_hit", "line:name", -8)])

shot("chamber", "chamber", pre=0.6, post=0.6,
     lines=[
         N("A newspaper prints the story. The House of Peers opens an inquiry, and a veiled young woman asks to be heard."),
         L("HAYDEE", "I am Haydée, the daughter of Ali Tebelin, pasha of Janina. That man sold my mother and me to a slave merchant. Here is the bill of sale.", gap=0.9, id="testify"),
         N("Fernand is found guilty of treason. He leaves the chamber in disgrace.", gap=0.9, id="guilty"),
     ],
     sfx=[("amb_court", "*", -10), ("crowd_gasp", "line:testify+6.0", -10), ("gavel", "line:guilty", -8)])

shot("opera", "opera", pre=0.6, post=0.8,
     lines=[
         N("Albert finds out that the Count was behind his father's ruin. In front of half of Paris, at the Opera, he challenges him to a duel.", id="ch"),
     ],
     sfx=[("amb_court", "*", -16), ("glove_slap", "line:ch+6.4", -6), ("crowd_gasp", "line:ch+6.8", -10)])

# --- ANIMATED: Mercedes's plea
shot("plea", "plea", lb=True, pre=1.0, post=1.0, xin=1.0,
     lines=[
         N("That night, a woman in a veil comes to the Count's house."),
         L("MERCEDES", "Edmond. You will not kill my son.", gap=1.4, id="edmond"),
         N("Nobody has called him by that name in twenty-three years.", gap=1.0, id="name"),
         L("COUNT", "Your husband sent me to prison, Mercédès. Fourteen years. Did you know that?", gap=0.9, id="husband"),
         L("MERCEDES", "No. I swear to you, I didn't. I thought you were dead. I have been unhappy too, Edmond.", gap=0.7, id="no"),
         L("COUNT", "Your son will live.", gap=1.3, id="live"),
         N("But a duel can't be called off without dishonor. So the Count makes a decision. In the morning, he will let Albert kill him.", gap=1.2, id="decide"),
     ],
     sfx=[("amb_clock_room", "*", -14), ("amb_fire", "*", -18)])

shot("duel", "duel", pre=0.8, post=0.6, label=["Vincennes", "Dawn"],
     lines=[
         N("At dawn, the Count arrives at the dueling ground, ready to die. But Mercédès has told her son the truth. Albert steps forward, and in front of all the witnesses, he apologizes."),
         L("ALBERT", "Monsieur, my father betrayed you. You had every right to punish him. I apologize.", gap=0.9, id="sorry"),
     ],
     sfx=[("amb_night_island", "*", -18), ("amb_wind", "*", -18), ("crowd_gasp", "line:sorry+5.4", -14)])

# --- ANIMATED: "Edmond Dantes!"
shot("reveal", "reveal", lb=True, pre=0.8, post=1.4, xin=0.8,
     lines=[
         N("Fernand comes to the Count's house in a rage, and demands to know who he really is."),
         L("FERNAND", "Who are you? Tell me your real name!", gap=0.8, id="who"),
         L("COUNT", "Of all my names, I need only tell you one. Look at me, Fernand. You have seen this face in your dreams, every night since you married Mercédès.", gap=3.2, id="look"),
         L("FERNAND", "Edmond Dantès!", gap=0.8, id="ed"),
     ],
     sfx=[("amb_clock_room", "*", -18), ("footsteps_stone", "line:who+2.2", -16), ("riser", "line:look+5.0", -12),
          ("impact_boom", "line:ed", -2), ("low_drone_hit", "line:ed+0.1", -6)])

shot("fernand_end", "fernandEnd", pre=0.6, post=1.6,
     lines=[
         N("Fernand stumbles home. From a window, he watches his wife and son walk out of the house, leaving behind his name and his money. As their carriage pulls away, a single pistol shot rings out.", id="shot"),
     ],
     sfx=[("amb_city_paris", "*", -16), ("horse_carriage", "line:shot+6.0", -10), ("gunshot_far", "end-2.0", -3)])

shot("auteuil", "auteuil", pre=0.6, post=0.6,
     lines=[
         N("Last comes the prosecutor, and his secret is the worst of all."),
         N("Twenty years ago, Villefort had an affair with a woman who would later marry Danglars. Their child was born in secret, at a house in the village of Auteuil. Villefort told her that the baby was dead, put him in a box, and buried him in the garden. Alive.", gap=0.8, id="affair"),
         N("A Corsican named Bertuccio, who had sworn a vendetta against Villefort, saw it all. He stabbed Villefort, dug up the box, and found the baby still breathing. Bertuccio now works for the Count. And the Count has bought that house.", gap=1.0, id="bertuccio"),
     ],
     sfx=[("amb_night_island", "*", -12), ("digging_shovel", "line:affair+12.0", -10, 4.0), ("body_fall", "line:bertuccio+5.0", -10)])

shot("benedetto", "cards", pre=0.4, post=0.6, mood="dark",
     cards=[["benedetto", "Andrea Cavalcanti", "Really Benedetto, an escaped convict"]],
     lines=[
         N("The baby grew up to be a criminal named Benedetto. The Count brings him to Paris disguised as a rich young Italian nobleman, Andrea Cavalcanti. Danglars, desperate for money, quickly engages his daughter to him."),
     ])

shot("poison", "poison", pre=0.5, post=0.6,
     lines=[
         N("Meanwhile, people in Villefort's house keep dying. His first wife's parents. An old servant. Someone in the house is a poisoner."),
         N("It's Villefort's second wife, Héloïse. She wants the family fortune for her little son, Édouard. The next person in her way is Valentine, Villefort's daughter.", gap=0.8, id="heloise"),
         N("Valentine is in love with Maximilien, the son of Morrel the shipowner. The Count watches over her. When the poison finally reaches her, he gives her a pill that makes her look dead. Everyone mourns her, including Maximilien, who wants to die too. The Count asks him to wait one month.", gap=0.8, id="valentine"),
         N("Villefort discovers who the poisoner is. Before he leaves for court, he gives his wife a choice: kill herself before he comes home, or face the scaffold.", gap=0.8, id="choice"),
     ],
     sfx=[("amb_clock_room", "*", -14), ("low_drone_hit", "line:choice+7.0", -12)])

shot("caderousse_end", "caderousseEnd", pre=0.4, post=0.6,
     lines=[
         N("By now, Caderousse is dead too. He tried to rob the Count's house, and was stabbed by the man he'd once been chained to in the prison galleys: Benedetto. Before he died, the Count told him who he really was."),
     ],
     sfx=[("amb_city_paris", "*", -20), ("amb_rain", "*", -16)])

shot("court", "court", pre=0.6, post=0.6,
     lines=[
         N("Benedetto goes on trial for the murder. The prosecutor is Villefort."),
         L("JUDGE", "Accused, what is your name?", gap=0.8),
         L("BENEDETTO", "I can't tell you my name, because I don't know it. But I can tell you my father's.", gap=0.6, id="father"),
         L("JUDGE", "Then tell us.", gap=0.4),
         L("BENEDETTO", "My father is the crown prosecutor. Monsieur de Villefort.", gap=0.9, id="vf"),
         N("Villefort doesn't deny it. In front of the whole court, he admits that it's true.", gap=1.4, id="admit"),
     ],
     sfx=[("amb_court", "*", -8), ("gavel", 0.6, -10), ("crowd_gasp", "line:vf+3.6", -4), ("gavel", "line:admit-1.0", -10)])

shot("villefort_home", "villefortHome", pre=0.6, post=0.6,
     lines=[
         N("He rushes home to stop his wife. He is too late. She has taken the poison, and she has taken her son with her."),
         N("The Count arrives to tell Villefort who he really is. Then he sees the boy. For the first time, the Count is shaken.", gap=1.0, id="boy"),
     ],
     sfx=[("amb_clock_room", "*", -12), ("low_drone_hit", "line:boy+4.2", -8)])

shot("beyond_quote", "quoteCard", pre=0.6, post=1.4,
     quote="He felt that he had passed beyond the bounds of vengeance, and that he could no longer say, “God is for and with me.”",
     cite="Chapter 111",
     lines=[N("He felt that he had passed beyond the bounds of vengeance, and that he could no longer say, God is for and with me.", at=0.8)])

shot("villefort_mad", "villefortMad", pre=0.6, post=1.0,
     lines=[
         N("Villefort loses his mind. The last time we see him, he is in the garden with a spade, digging, looking for the child he buried twenty years before."),
     ],
     sfx=[("amb_night_island", "*", -14), ("digging_shovel", 1.0, -8, 12.0)])

shot("danglars_flight", "danglarsFlight", pre=0.6, post=0.6,
     lines=[
         N("Finally, Danglars. Ruined, he runs from Paris with five million francs that belong to the city's hospitals, and heads for Rome. Luigi Vampa's bandits are waiting for him on the road."),
     ],
     sfx=[("horse_carriage", 0.4, -8, 10.0), ("amb_wind", "*", -16)])

shot("danglars_cell", "danglarsCell", pre=0.6, post=0.6,
     lines=[
         N("They lock him up and give him nothing to eat. When he begs for food, he's told he can buy it. A chicken costs a hundred thousand francs."),
         L("DANGLARS", "A hundred thousand francs! For a chicken?", gap=0.9, id="chicken"),
         L("BANDIT", "That's the price, Excellency.", gap=0.5),
         N("Day after day, he pays, until almost all of the stolen money is gone. Then the Count steps out of the shadows.", gap=1.0, id="steps"),
     ],
     sfx=[("amb_cave", "*", -8), ("coins_cascade", "line:steps+2.0", -12), ("coin_drop", "line:steps+4.6", -10)])

shot("danglars_count", "danglarsCell", pre=0.6, post=0.6, phase="count",
     lines=[
         L("COUNT", "I am he whom you sold and dishonored. I am he whose father you condemned to die of hunger. I am he whom you also condemned to starvation, and who yet forgives you, because he hopes to be forgiven. I am Edmond Dantès!", id="iam"),
         N("He lets Danglars go, with fifty thousand francs. When Danglars stops to drink from a stream, he sees in the water that his hair has turned completely white.", gap=1.4, id="white"),
     ],
     sfx=[("amb_cave", "*", -12), ("low_drone_hit", "line:iam+16.0", -8)])

# ---------------------------------------------------------------- PART SIX
shot("p6_title", "partTitle", pre=0, post=0, min_dur=5.5, trans="black", xin=1.0,
     num="Part Six", name="Wait and Hope", sub="Monte Cristo, October 1838", motif="sail",
     sfx=[("whoosh_deep", 0.2, -10)])

shot("return_if", "seaFortress", pre=0.6, post=0.6, tod="day", push=[1.25, 1.05],
     lines=[
         N("After the death of Villefort's son, the Count is no longer sure that what he has done is right. He goes back to Marseille, takes a boat out to the Château d'If, and stands once more in his old cell."),
     ],
     sfx=[("amb_sea_calm", "*", -6), ("amb_wind", "*", -16), ("gull", 3.0, -16)])

shot("goodbye", "goodbye", pre=0.6, post=1.0,
     lines=[
         N("Mercédès is living quietly in Marseille now, in the little house where Edmond's father once lived. Albert has joined the army in Africa, under a new name."),
         N("Edmond and Mercédès say goodbye. Too much has happened for them to go back.", gap=1.0, id="bye"),
     ],
     sfx=[("amb_harbor", "*", -18)])

shot("island_night", "islandNight", pre=0.6, post=0.8,
     label=["Monte Cristo", "5 October 1838"],
     lines=[
         N("On the fifth of October, Maximilien Morrel arrives on the island of Monte Cristo. He has waited the month the Count asked for, and he still wants to die."),
         N("The Count gives him something to drink. Maximilien believes it's poison. As he drifts away, he sees Valentine kneeling beside him. She's alive.", gap=1.0, id="drink"),
     ],
     sfx=[("amb_night_island", "*", -10), ("magic_shimmer", "line:drink+8.6", -8)])

# --- ANIMATED: wait and hope
shot("finale_letter", "finale", lb=True, pre=1.0, post=0.8, phase="letter",
     lines=[
         N("In the morning, the Count is gone. Jacopo, his loyal sailor, hands them a letter."),
         L("COUNT", "There is neither happiness nor misery in the world; there is only the comparison of one state with another, nothing more. He who has felt the deepest grief is best able to experience supreme happiness.", gap=1.2, id="l1"),
         L("COUNT", "Live, then, and be happy, beloved children of my heart, and never forget that until the day when God shall deign to reveal the future to man, all human wisdom is contained in these two words: Wait, and hope.", gap=1.0, id="l2"),
     ],
     sfx=[("amb_sea_calm", "*", -10), ("gull", 3.0, -18), ("paper_rustle", 4.0, -14)])

shot("finale_sail", "finale", lb=True, pre=0.8, post=0.6, xin=1.2, phase="sail",
     lines=[
         N("Far out on the water, a white sail is heading for the horizon. The Count is leaving, and Haydée, who has loved him for years, is going with him."),
         L("MAXIMILIEN", "Gone! Goodbye, my friend. Goodbye, my father.", gap=1.0, id="gone"),
         L("VALENTINE", "Hasn't the Count just told us? All human wisdom is in two words. Wait, and hope.", gap=0.8, id="wait"),
     ],
     sfx=[("amb_sea_calm", "*", -8), ("gull", 6.0, -18), ("sail_flap", 2.0, -18)])

shot("wait_hope", "titleCard", pre=0, post=0, min_dur=7.5, xin=1.5, variant="waithope",
     title="Wait and Hope", sfx=[("magic_shimmer", 0.5, -8)])

# ---------------------------------------------------------------- EPILOGUE
shot("epi_dumas", "epilogue", pre=0.8, post=0.6, phase="dumas", trans="black", xin=1.2,
     lines=[
         N("Dumas wrote the novel with a collaborator, Auguste Maquet. The idea came from a real police file about a Paris shoemaker named François Picaud. In 1807, jealous friends falsely accused him, and he spent years in prison. When he got out, he took his revenge."),
         N("Dumas had his own reasons to care about prisoners. His father, a general in the French army, was held in an Italian prison for two years. He came home in poor health, and died when Dumas was three.", gap=1.0, id="father"),
     ],
     sfx=[("amb_fire", "*", -20), ("page_turn", 2.0, -16)])

shot("epi_if", "seaFortress", pre=0.6, post=0.6, tod="golden", push=[1.0, 1.12],
     lines=[
         N("The Château d'If still stands. You can take a boat out and visit it today, and the guides will show you the cell of Edmond Dantès, even though he never existed."),
     ],
     sfx=[("amb_sea_calm", "*", -8), ("gull", 2.0, -16)])

shot("epi_close", "epilogue", pre=0.6, post=1.4, phase="close",
     lines=[
         N("It's a story about a terrible injustice, an impossible escape, and a revenge planned for years. But it ends with a man who learns when to stop, and chooses hope. That's a big part of why readers have loved it for nearly two hundred years."),
     ],
     sfx=[("book_close", "end-1.2", -8)])

shot("end_title", "endCredits", pre=0, post=0, min_dur=16.0, xin=1.2,
     sfx=[("magic_shimmer", 0.6, -12)])


# ---------------------------------------------------------------- MUSIC CUES
# (mood, first shot, last shot, intensity, end, extra)
MUSIC = [
    ("prison",       "open_sea",      "open_tally",     0.35, "fade", {}),
    ("mystery",      "open_tease",    "open_tease",     0.55, "cut",  {"fade_in": 0.5}),
    ("main_theme",   "title",         "title",          0.9,  "resolve", {"accents_at": [("title", 0.05)]}),
    ("montage",      "intro_paper",   "contents",       0.45, "resolve", {}),
    ("main_theme",   "p1_title",      "p1_title",       0.6,  "fade", {}),
    ("marseille",    "harbor_arrival", "cards_family",  0.55, "fade", {}),
    ("conspiracy",   "cards_rivals",  "letter_crumple", 0.5,  "fade", {}),
    ("feast",        "feast_room",    "feast_room",     0.65, "cut",  {}),
    ("intrigue",     "feast_arrest",  "feast_after",    0.75, "fade", {"accents_at": [("feast_arrest", 0.6)]}),
    ("villefort",    "villefort_card", "burn",          0.5,  "fade", {}),
    ("despair",      "boat_night",    "register",       0.5,  "fade", {}),
    ("main_theme",   "p2_title",      "p2_title",       0.5,  "fade", {}),
    ("prison",       "cell_alone",    "cell_years",     0.4,  "fade", {}),
    ("mystery",      "scratching",    "faria_emerges",  0.4,  "fade", {}),
    ("hope",         "faria_card",    "lessons",        0.5,  "fade", {}),
    ("conspiracy",   "deduction",     "deduction",      0.55, "fade", {}),
    ("mystery",      "spada",         "spada",          0.6,  "fade", {}),
    ("elegy",        "faria_death",   "faria_death",    0.5,  "fade", {}),
    ("escape_tension", "esc_swap",    "esc_throw",      0.7,  "cut",  {}),
    ("escape_climax", "esc_fall",     "esc_fall",       0.95, "hit",  {}),
    ("underwater",   "esc_quote",     "esc_underwater", 0.6,  "cut",  {}),
    ("escape_climax", "esc_storm",    "esc_storm",      0.85, "fade", {}),
    ("triumph",      "esc_dawn",      "mirror",         0.7,  "fade", {}),
    ("main_theme",   "p3_title",      "p3_title",       0.6,  "fade", {}),
    ("mystery",      "smugglers_map", "treasure_rock",  0.5,  "fade", {}),
    ("treasure",     "treasure_cave", "treasure_cave",  0.85, "resolve", {}),
    ("sorrow",       "marseille_grey", "losses",        0.5,  "fade", {}),
    ("conspiracy",   "busoni",        "busoni",         0.45, "fade", {}),
    ("intrigue",     "morrel_clock",  "morrel_clock",   0.55, "fade", {}),
    ("uplift",       "new_pharaon",   "new_pharaon",    0.75, "fade", {}),
    ("vengeance",    "farewell_quote", "farewell_quote", 0.7, "resolve", {}),
    ("main_theme",   "p4_title",      "p4_title",       0.65, "fade", {}),
    ("vengeance",    "count_study",   "enemies_now",    0.55, "fade", {}),
    ("carnival",     "rome",          "rome",           0.7,  "fade", {}),
    ("catacombs",    "catacombs",     "catacombs",      0.5,  "fade", {}),
    ("waltz",        "paris",         "paris",          0.6,  "fade", {}),
    ("plea",         "recognition",   "recognition",    0.45, "fade", {}),
    ("intrigue",     "method",        "method",         0.55, "fade", {}),
    ("main_theme",   "p5_title",      "p5_title",       0.7,  "fade", {}),
    ("intrigue",     "telegraph",     "telegraph",      0.6,  "fade", {}),
    ("eastern",      "haydee",        "janina",         0.6,  "fade", {}),
    ("courtroom",    "chamber",       "opera",          0.6,  "fade", {}),
    ("plea",         "plea",          "duel",           0.55, "fade", {}),
    ("revelation",   "reveal",        "reveal",         0.9,  "fade", {"accents_at": [("reveal", "line:ed")]}),
    ("tragedy",      "fernand_end",   "fernand_end",    0.55, "fade", {}),
    ("mystery",      "auteuil",       "benedetto",      0.55, "fade", {}),
    ("intrigue",     "poison",        "caderousse_end", 0.5,  "fade", {}),
    ("courtroom",    "court",         "court",          0.7,  "fade", {"accents_at": [("court", "line:vf+3.6")]}),
    ("tragedy",      "villefort_home", "villefort_mad", 0.6,  "fade", {}),
    ("comic_dark",   "danglars_flight", "danglars_cell", 0.5, "fade", {}),
    ("vengeance",    "danglars_count", "danglars_count", 0.6, "fade", {}),
    ("main_theme",   "p6_title",      "p6_title",       0.5,  "fade", {}),
    ("elegy",        "return_if",     "goodbye",        0.45, "fade", {}),
    ("hope",         "island_night",  "island_night",   0.5,  "fade", {}),
    ("finale",       "finale_letter", "wait_hope",      0.85, "resolve", {}),
    ("credits",      "epi_dumas",     "end_title",      0.45, "resolve", {}),
]
