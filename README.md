# Day Planner — GitHub Pages par kaise upload karein

## Ek baar ki setting (10 minute)

1. **GitHub account** — github.com par sign in karein (agar nahi hai to free account banayein).
2. **Naya repository banayein**:
   - GitHub par **+** icon → **New repository**
   - Repository name: `aapka-username.github.io`
     (⚠️ `aapka-username` ki jagah apna GitHub username likhein — ye naam EXACT aisa hi hona chahiye)
   - **Public** rakhein, "Add a README" ko tick mat karein → **Create repository**
3. **Files upload karein**:
   - Repository page par **"uploading an existing file"** link par click karein
   - Is zip ke andar ki SABHI cheezein (demo folder, index.html, 404.html, fav-sd.png, README.md) drag karke chhod dein
   - Neeche **Commit changes** par click karein
4. **Pages on karein** (aksar apne aap ho jata hai):
   - Repository → **Settings** → **Pages** → Source: **Deploy from a branch**, Branch: **main**, Folder: **/(root)** → Save
5. **1-3 minute intezaar** — phir site yahan live hogi:

   `https://aapka-username.github.io/demo/day-planner`

   Yahi link aap WhatsApp/family mein share kar sakte hain — har banda apna account bana kar apna data apne device par save karega.

## Naya: Multi-account system (login gate)

Ab site kholte hi ek chhota login card aata hai — **kaun planner khol raha hai**:

- **Naya account** — naam + optional 4-digit PIN. Har account ka poora data alag hai (plans, habits, money, journal — sab).
- Pehla account banate waqt aapka **purana data usmein apne aap copy** ho jata hai — kuch miss nahi hota.
- **Guest** — bina account, purane tarike ka data.
- **Account badalna** — Tools panel (side button) → **Lock & switch**. Site dobara login card dikhayegi.
- **PIN bhool gaye?** — PIN screen par "PIN yaad nahi?" link — data safe rehta hai, sirf PIN hattta hai.
- Account delete karna ho to login card par us row ke **✕** se (uska data bhi mit jata hai).

Note: ye accounts usi browser/device mein kaam karte hain (localStorage). Doosre device par wahi data chahiye to Tools → **Download backup** file se **Restore** kar lo.

## Baar baar yaad rakhein

- Data har device ke browser mein save hota hai (localStorage). Naya phone = khali planner.
- Data kabhi uthana ho to Tools (⇄ button) → **Download backup**, aur wapas lane ke liye **Restore backup**.
- Phone par app jaisa chalane ke liye browser mein site khol kar "Add to Home Screen" ya panel ke **Install app** button ka use karein.

## Music file baad mein

Music file aap bhejenge to us site ke saath jodkar zip dobara bana diya jayega — bas naye files ko isi tarah GitHub par replace kar dena hoga.
