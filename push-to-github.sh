#!/bin/bash

# Automated GitHub Repository Creation and Push
# Repository: agentic-travel-booking

set -e

echo "🚀 Setting up agentic-travel-booking repository..."
echo ""

# Check if gh is authenticated
if ! gh auth status &> /dev/null; then
    echo "❌ GitHub CLI not authenticated."
    echo ""
    echo "Please authenticate first:"
    echo "  gh auth login --web"
    echo ""
    echo "Or use a token:"
    echo "  export GH_TOKEN=your_github_token"
    echo ""
    exit 1
fi

echo "✅ GitHub CLI authenticated"
echo ""

# Create repository
echo "📦 Creating repository: agentic-travel-booking"
gh repo create agentic-travel-booking \
    --public \
    --description "AI-powered travel booking service for ACP - Book flights and hotels with natural language" \
    --source=. \
    --remote=origin \
    --push

echo ""
echo "✅ Repository created and code pushed!"
echo ""
echo "🔗 Repository URL: https://github.com/$(gh api user -q .login)/agentic-travel-booking"
echo ""
echo "📝 Next steps:"
echo "  1. Verify files at the repository URL above"
echo "  2. Add repository topics: acp, travel, ai-agent, typescript"
echo "  3. Apply to ACP marketplace: https://acp.virtuals.io/marketplace/apply"
echo ""
