// Card copy. `counted` is the same joke showing the real count. Level is only used for filtering and never printed.
export const themes={"countdown": "The countdown", "offers": "Offers & deliveries"};
export const cards=[
 {"id": "v2-just-so-you-know", "title": "Just so you know", "level": 2, "themes": ["countdown"], "format": "classic", "text": "A few to go. Just thought you should know, in case your evening was looking empty.", "counted": "{Left} to go. Just thought you should know, in case your evening was looking empty."},
 {"id": "v2-helpfulness", "title": "Helpfulness", "level": 2, "themes": ["countdown"], "format": "classic", "text": "More to go. How helpful are you feeling?", "counted": "{Left} left. How helpful are you feeling?"},
 {"id": "v2-delivery", "title": "Delivery", "level": 2, "themes": ["offers"], "format": "shipping", "text": "I’ve got a delivery for you. Let me know where to drop it off."},
 {"id": "v2-free-minute", "title": "Free minute", "level": 2, "themes": ["countdown"], "format": "classic", "text": "A few to go, in case you had a free minute. Or three.", "counted": "{Left} to go, in case you had a free minute. Or three."},
 {"id": "v2-no-pressure", "title": "No pressure", "level": 2, "themes": ["countdown"], "format": "classic", "text": "Still some left. No pressure. Some pressure.", "counted": "{Left} left. No pressure. Some pressure."},
 {"id": "v2-deadline", "title": "Deadline", "level": 2, "themes": ["countdown"], "format": "classic", "text": "Still some to go and the deadline’s closer than you’d think. Clear your evening.", "counted": "{Left} to go and the deadline’s closer than you’d think. Clear your evening."},
 {"id": "v2-home-stretch", "title": "Home stretch", "level": 2, "themes": ["countdown"], "format": "classic", "text": "The countdown is on. Thought you might want to be there for some of it.", "counted": "Down to {left}. Thought you might want to be there for some of it."},
 {"id": "v2-moral-support", "title": "Moral support", "level": 2, "themes": ["offers"], "format": "classic", "text": "I’m behind schedule on a very important project. I was hoping you’d offer more than moral support."},
 {"id": "v2-calendar", "title": "Calendar", "level": 2, "themes": ["offers"], "format": "classic", "text": "Just checking my calendar. You appear to be free and I appear to be full."},
 {"id": "v2-saved-you-some", "title": "Saved you some", "level": 2, "themes": ["countdown"], "format": "classic", "text": "Plenty left. I’ve saved you a few.", "counted": "{Left} left. I’ve saved you {left:it|a few}."},
 {"id": "v2-thorough", "title": "Thorough", "level": 4, "themes": ["countdown"], "format": "classic", "text": "More to go, and I plan to be very thorough about every one.", "counted": "{Left} to go, and I plan to be very thorough about {left:it|every one}."},
 {"id": "v2-saved-up", "title": "Saved up", "level": 4, "themes": ["offers"], "format": "classic", "text": "I’ve got a big one saved up. Tell me where you want it."},
 {"id": "v2-manners", "title": "Manners", "level": 4, "themes": ["countdown"], "format": "classic", "text": "Several left. None of them need to be polite.", "counted": "{Left} left. {left:It doesn’t need|None of them need} to be polite."},
 {"id": "v2-on-purpose", "title": "On purpose", "level": 4, "themes": ["offers"], "format": "classic", "text": "I’m fully loaded and you’re bending over like that on purpose."},
 {"id": "v2-lipstick", "title": "Lipstick", "level": 4, "themes": ["countdown"], "format": "classic", "text": "More to go. You’ll want to skip the lipstick.", "counted": "{Left} to go. You’ll want to skip the lipstick."},
 {"id": "v2-dress-code", "title": "Dress code", "level": 4, "themes": ["offers"], "format": "classic", "text": "This next one’s been building all day. Dress for mess."},
 {"id": "v2-late-for-work", "title": "Late for work", "level": 4, "themes": ["countdown"], "format": "classic", "text": "A few left. I’d like at least one of them to make you late for work.", "counted": "{Left} left. I’d like {left:it|at least one of them} to make you late for work."},
 {"id": "v2-all-afternoon", "title": "All afternoon", "level": 4, "themes": ["offers"], "format": "classic", "text": "I’ve been thinking about you all afternoon, and now there’s a lot to deal with."},
 {"id": "v2-warm-up", "title": "Warm up", "level": 4, "themes": ["countdown"], "format": "classic", "text": "More to go. Stretch first.", "counted": "{Left} to go. Stretch first."},
 {"id": "v2-lovely-mess", "title": "Lovely mess", "level": 4, "themes": ["offers"], "format": "classic", "text": "I could finish this one by myself, but you make such a lovely mess."},
 {"id": "v2-wear-it", "title": "Wear it", "level": 4, "themes": ["countdown"], "format": "classic", "text": "A few left, and I want you wearing at least one of them.", "counted": "{Left} left, and I want you wearing {left:it|at least one of them}."},
 {"id": "v2-fresh-and-overdue", "title": "Fresh and overdue", "level": 4, "themes": ["offers"], "format": "shipping", "text": "One load, fresh and overdue. You know what to do with it."}
];
export const replies=[
 ['Request approved','Request approved. Report to the bedroom at your earliest convenience.'],
 ['Rescheduled','Your delivery has been rescheduled for after the dishes. You do the dishes.'],
 ['Counter offer','Counter-offer received. Mine involves snacks first and no socks.'],
 ['Not tonight','Not tonight, but you are still very cute. Cuddle voucher enclosed.'],
 ['Signature required','I will sign for it. In lipstick.'],
 ['Out of office','Out of energy. Back tomorrow with interest.']
];
export const coupons=[
 ['kiss','One unhurried kiss','No phones. No rushing.'],
 ['massage','Twenty-minute massage','Recipient picks the spot.'],
 ['peas','Frozen peas delivery','Served with sympathy.'],
 ['date','Date night, your pick','Pants negotiable.'],
 ['sleep','One full sleep-in','I handle the morning.'],
 ['wildcard','Wildcard','Ask nicely. Either of us may say no.']
];
export const bingo=['Kiss in the kitchen','Phones off for an hour','Shared shower','Slow dance','Compliment in public','Breakfast in bed','Back rub','Flirty text at work','Nap together','Try a new room','Lights low','Wear the good underwear','Free square','Make out like teenagers','Cook together','Leave a note','Whisper something','Movie, barely watched','Hand on thigh','Morning cuddle','Recreate a first date','Lock the door','Laugh until it hurts','Early bedtime','Say what you like'];
