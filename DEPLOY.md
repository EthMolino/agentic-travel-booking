# 🚀 Quick Deploy to GitHub

## One-Line Deploy

After authenticating with GitHub CLI, run:

```bash
cd virtuals-travel-acp && ./push-to-github.sh
```

## Step-by-Step

### 1. Authenticate GitHub CLI (one-time)

```bash
gh auth login --web
```

Follow the prompts:
- Choose: **HTTPS**
- Authenticate Git: **Yes**
- Copy the code shown (e.g., `18A5-8B11`)
- Browser will open → paste code → authorize

### 2. Push to GitHub

```bash
cd virtuals-travel-acp
./push-to-github.sh
```

### 3. Verify

Visit: `https://github.com/YOUR_USERNAME/agentic-travel-booking`

### 4. Apply to ACP Marketplace

Portal: https://acp.virtuals.io/marketplace/apply

Use the template in `ACP_MARKETPLACE_APPLICATION.md`

---

## Alternative: Manual Push

If CLI doesn't work:

```bash
# 1. Create repo manually at github.com/new
#    Name: agentic-travel-booking
#    Visibility: Public

# 2. Push code
git remote add origin https://github.com/YOUR_USERNAME/agentic-travel-booking.git
git push -u origin main
```

---

## Security Checklist ✅

All sensitive data removed/protected:
- ✅ No API keys in code
- ✅ `.env` in `.gitignore` (not committed)
- ✅ Only example env files committed
- ✅ Public wallet addresses OK (agent identities)
- ✅ Email addresses OK (public contact)

---

## Repository Contents

32 files ready to push:
- ✅ Complete travel booking system
- ✅ Security implementation
- ✅ Natural language parser
- ✅ Documentation
- ✅ Test suites
- ✅ Deployment guides

**No sensitive information in repository.**

---

## After Push

1. **Add Topics** (on GitHub):
   - `acp`
   - `travel`
   - `ai-agent`
   - `typescript`
   - `amadeus-api`
   - `security`

2. **Configure Secrets** (for deployment):
   - Settings → Secrets → Actions
   - Add: `ENCRYPTION_KEY`, `ENCRYPTION_SALT`

3. **Apply to Marketplace**:
   - Fill application: `ACP_MARKETPLACE_APPLICATION.md`
   - Submit with repo URL
   - Wait 3-4 weeks for approval

---

**Ready to deploy!** 🎉
