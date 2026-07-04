# Programming Guidelines (projects)

These guidelines apply to all projects under `projects/`.

## Language and Comments
- Source code comments must be written in Korean.
- Add a one-line comment before each function when practical, especially in teaching/demo code.
- Keep comments short and focused on intent, assumptions, or non-obvious logic.
- Prefer one-line comments; use multi-line comments only when one line is not enough to explain the intent clearly.
- Do not add comments for trivial lines.
- User-facing UI text should default to Korean unless a feature explicitly requires English.
- 한국어 사용자 문구/프롬프트의 명령형 톤은 가능하면 부드럽게 유지한다 (예: "반환하라" 대신 "반환해", "쓰지 마라" 대신 "쓰지마").

### Comment examples
```python
# Input data preprocessing: replace missing values with the median
# Limit API retry attempts to a maximum of 3
```

## Naming
- Use English for identifiers (variables, functions, classes, files), unless domain terms are better in Korean.
- Use descriptive names; avoid one-letter names except loop indices.
- Prefer consistent naming style per language:
  - Python: `snake_case` for functions/variables, `PascalCase` for classes.
  - Google Apps Script: `camelCase` for functions/variables, `UPPER_SNAKE_CASE` for top-level constants.

## Project Structure
- Keep each app self-contained in its own directory under `projects/`.
- Put service/business logic in dedicated modules (`core/`, `utils/`, etc.), not directly in UI entry files.
  - Use `core/` as the standard directory name for business logic (API calls, persistence, data processing).
  - Typical core modules: `ai_client.py` (external service integration), `storage.py` (data persistence).
- Keep data files in a `data/` directory and avoid hard-coded absolute paths.
- Google Apps Script exception:
  - For small teaching/demo apps, a single `Code.gs` file is acceptable and often preferred.
  - If the Apps Script project grows, then split by responsibility (`main.gs`, `llm.gs`, `sheet.gs`, etc.).
  - Prefer the simplest structure that still makes the execution flow easy to explain.

## Error Handling
- Fail with clear, actionable messages.
- Catch exceptions at boundaries (UI/API I/O), not everywhere.
- Avoid silent `except` blocks.
- When an error occurs, prefer showing the explicit error message to the user over returning a vague fallback result.
- Avoid hidden fallback behavior that masks failures (for example, silently switching to simplified output) unless product requirements explicitly demand it.

## Dependencies and Config
- Pin or reasonably constrain versions in `requirements.txt`.
- Use environment variables for secrets and API keys.
- Use shared `projects/.env` as the default env file for all apps under `projects/`.
- Do not create per-app `.env` files by default (e.g., `projects/<app>/.env`).
- Exception rule: per-app `.env` is allowed only when an app has truly isolated runtime/deployment requirements.
- If new env vars are introduced, update `projects/.env.example` (single source of truth).
- Google Apps Script exception:
  - In Apps Script code, secrets should be read from Script Properties, not hard-coded.
  - Keep the Script Properties key names as top-level constants (for example `OPENAI_API_KEY`).
  - If a GAS app depends on a new secret or ID, document it in `projects/.env.example` and in the app's setup guide.

## Readability and Simplicity
- Prefer simple, explicit logic over clever one-liners.
- Split large functions into small units with a single responsibility.
- Break code into functions so the control flow is easy to explain.
- Aim for each function body to be about 20 lines or fewer when practical.
- Treat the 20-line guideline as a preference, not a rule to satisfy by creating many one-line wrapper functions.
- If a function grows beyond that, first consider whether it is doing more than one conceptual step.
- When splitting code, prefer a few meaningful functions over many tiny helpers that obscure the main flow.
- In short functions, prefer no blank lines inside the function body unless they clarify distinct conceptual steps.
- Keep duplication low, but do not over-abstract prematurely.
- For Google Apps Script teaching examples, optimize first for explainability.
- In small GAS demos, prefer a short linear flow over extra abstraction layers.
- Keep comments minimal when slides or teaching notes already explain the code.

## Google Apps Script Guidelines
- Default to a beginner-friendly structure for GAS examples.
- Place the entry function at the beginning of the script, immediately after top-level constants.
- A small GAS example should usually read top-to-bottom in this order:
  - constants
  - entry function
  - storage or output helper
  - domain logic
  - external API call
- Use a distinct entry function name that matches the app purpose (for example `runGmailSummaryAgent()`), instead of reusing the same generic entry name across different scripts.
- Prefer built-in Apps Script services directly (`GmailApp`, `SpreadsheetApp`, `PropertiesService`, `UrlFetchApp`) instead of wrapping them too early.
- Keep user-visible sheet/tab names simple when the app is simple (for example `Sheet1`).
- Use `Logger.log(...)` sparingly for milestone events, not for every intermediate value.
- When returning fallback text from GAS helpers, keep the message short and understandable for beginners.

## Streamlit UI Spacing
- For Streamlit apps under `projects/`, keep a consistent top spacing by setting `.block-container` `padding-top` to `2rem`.
- Apply this right after `st.set_page_config(...)` using `st.markdown(..., unsafe_allow_html=True)`.

## Testing and Validation
- Add or update tests for behavior changes when feasible.
- For UI apps, at least verify core user flow manually (input -> action -> output).
- Run lint/type checks if configured in the project.

## Git and Change Scope
- Keep changes focused and minimal for each task.
- Do not modify unrelated files.
- Document significant behavior changes in the relevant README.

## Documentation Rule
- If code behavior is changed, update nearby docs in the same PR/task.
- Keep examples runnable and in sync with the current code.
