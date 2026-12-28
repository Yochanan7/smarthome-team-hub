# Smart Home IoT — 5-Member Team Hub

Mobile-friendly real-time web app for your **Smart Home Automation System Using IoT** project (CS5053NP, Itahari International College).

## Features
- **Homepage with all 5 Team Members**: John Limbu, Kristina Baskota, Babin Maden, Manita Dhakal, and Yujal Poudel.
- **Tasks & Things to Buy** buttons inside each member's page.
- **Things to Buy** shows **Equipment Name on the left** and **Nepali Price (Rs.) on the right**, with tap-to-edit prices, bought checkboxes, subtotals, and a **Total Budget + ÷5 Per-Person Split**.
- **Real-Time Group Chat** synced across all 5 phones instantly.
- **Auto-Update**: Whenever you edit the code on your laptop and push/redeploy (or save locally), all 5 connected phones automatically reload and get the latest version!

## Run Locally (On Your Laptop + Same Wi-Fi)
```bash
npm start
```
Then open `http://localhost:3000` on your laptop, or `http://<YOUR-LAPTOP-IP>:3000` on all 5 phones connected to the same Wi-Fi/hotspot.

## Share Over the Internet + Auto-Update All 5 Phones (Free on Render.com)
1. Push this folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New Web Service** → connect your GitHub repo.
3. Set:
   - **Build Command**: *(leave empty)*
   - **Start Command**: `node server.js`
   - **Plan**: Free
4. Share the generated `https://your-app.onrender.com` link with all 5 members (they can tap **"Add to Home Screen"** on mobile).
5. Whenever you edit code on your laptop and run `git push`, Render auto-deploys in ~30 seconds and all 5 phones automatically get the new update!
