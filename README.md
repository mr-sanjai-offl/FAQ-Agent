# 🤖 FAQ Agent

A production-grade, AI-powered FAQ assistant built with **Flask** and **OpenRouter AI**. Users can upload their own FAQ knowledge base in multiple formats (JSON, CSV, or TXT) and chat with an intelligent agent that answers questions strictly based on the uploaded data.

---

## 🌟 Features

- **Multi-format Knowledge Upload**: Supports uploading FAQ data via JSON, CSV, or plain text (`TXT`).
- **Flexible Data Parsers**:
  - **JSON**: Accepts lists of FAQ objects or nested properties under common keys (e.g. `faqs`, `data`, `questions`).
  - **CSV**: Automatically detects standard header patterns like `question`/`answer` or `q`/`a`.
  - **TXT**: Parses unstructured documents containing question-answer blocks, standard `Q:` and `A:` formats, or double-newline separated paragraphs.
- **Strict Guardrails & Security**: Includes prompt injection defenses and strict instructions preventing the model from hallucinating information, exposing internal system details, or answering out-of-scope queries.
- **Sleek & Interactive UI**: Provides a clean web interface with:
  - Sidebar for uploading files, browsing, searching, and managing loaded FAQ entries.
  - Interactive chat panel with suggestions, conversation history support, and typing indicators.
- **Vercel Native Deployment**: Configured out-of-the-box for cloud hosting via Vercel Serverless Functions.

---

## 📂 Project Structure

```text
FAQ-Agent-main/
└── FAQ-Agent-main/
    ├── app.py                # Flask Backend & API routes
    ├── requirements.txt      # Python dependencies
    ├── vercel.json           # Vercel deployment configuration
    ├── index.html            # Web app frontend layout
    ├── index.css             # Frontend styling
    ├── script.js             # Frontend logic & API interaction
    └── sample-faq.json       # Sample FAQ dataset for quick testing
```

---

## 🛠️ Getting Started

### Prerequisites

- **Python 3.8+**
- **OpenRouter API Key** (Get your key from [OpenRouter](https://openrouter.ai/keys))

### Configuration

Create a `.env` file inside the `FAQ-Agent-main/FAQ-Agent-main/` directory:

```env
OPENROUTER_API_KEY=your_api_key_here
```

*Note: The app defaults to using the `nvidia/nemotron-3-ultra-550b-a55b:free` model on OpenRouter, which can be modified in `app.py`.*

### Local Installation & Run

1. Clone or navigate to the repository directory:
   ```bash
   cd FAQ-Agent-main/FAQ-Agent-main
   ```

2. Install python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Launch the development server:
   ```bash
   python app.py
   ```

4. Open the application in your browser:
   ```text
   http://localhost:55001
   ```

---

## 📝 Knowledge Base Format Guidelines

When uploading your FAQ files, make sure they adhere to one of the following formats:

### 1. JSON Format
Should be a simple array of objects, containing `question` and `answer` keys:
```json
[
  {
    "question": "How do I create an account?",
    "answer": "To create an account, click the 'Sign Up' button on the top-right corner of the homepage. Fill in your email address, choose a strong password, and click 'Create Account'. You will receive a verification email within 5 minutes. Click the link in the email to activate your account."
  }
]
```

### 2. CSV Format
Requires a header row with `question` and `answer` columns (case-insensitive, can also use `q`/`a` or `query`/`response`):
```csv
question,answer
"What payment methods do you accept?","We accept Visa, Mastercard, and PayPal."
```

### 3. Plain Text (TXT) Format
Supports standard `Q:` and `A:` prefix blocks, or double-newline separated paragraph blocks:
```text
Q: How do I invite team members?
A: Go to Settings > Team > Invite Members, fill in their email, and send the invite.

Q: What is the refund policy?
A: We offer a 14-day money-back guarantee for all plans.
```

---

## 🔌 API Documentation

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `GET /` | `GET` | Serves the web frontend UI. |
| `GET /api/status` | `GET` | Returns API status, OpenRouter configuration state, loaded FAQ count, and the active LLM. |
| `POST /api/upload` | `POST` | Uploads a `.json`, `.csv`, or `.txt` file and replaces the current in-memory FAQ knowledge base. |
| `GET /api/faqs` | `GET` | Retrieves the current list of loaded FAQ entries. |
| `POST /api/chat` | `POST` | Processes a chat message (`{ "message": "...", "history": [] }`) and returns the AI's response. |
| `POST /api/sample` | `POST` | Loads the bundled `sample-faq.json` file as the current FAQ knowledge base. |
| `POST /api/clear` | `POST` | Clears all FAQs from the server's in-memory storage. |

---

## 🚀 Deployment

The project contains a `vercel.json` file. To deploy to Vercel:

1. Install the Vercel CLI:
   ```bash
   npm i -g vercel
   ```
2. Link your project and deploy:
   ```bash
   vercel
   ```
3. Set your production environment variables (e.g. `OPENROUTER_API_KEY`) on the Vercel Dashboard.
