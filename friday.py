import subprocess
import os
from datetime import datetime

MEMORY_FOLDER = r"C:\FRIDAY\Memory"
BRAIN_FILE = os.path.join(MEMORY_FOLDER, "deva_brain.txt")

# Load memory
def load_memory():
    memory = ""

    files = [
        "profile.json",
        "projects.json",
        "goals.json",
        "about_deva.txt",
        "deva_brain.txt",
        "personality.json",
        "weaknesses.json",
        "ideas.json"
    ]

    for file in files:
        path = os.path.join(MEMORY_FOLDER, file)

        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    memory += "\n\n"
                    memory += f.read()
            except:
                pass

    return memory


print("FRIDAY Ready")
print("=" * 50)

while True:

    user = input("\nDeva: ")

    if user.lower() in ["exit", "quit"]:
        break

    # Remember command
    if user.lower().startswith("remember:"):

        memory_text = user[9:].strip()

        with open(BRAIN_FILE, "a", encoding="utf-8") as f:
            f.write(
                f"\n[{datetime.now().strftime('%Y-%m-%d %H:%M')}]\n"
            )
            f.write(memory_text + "\n")

        print("\nFRIDAY:")
        print("Memory saved successfully.")
        continue

    memory = load_memory()

    prompt = f"""
You are FRIDAY.

You are Deva's personal AI assistant.

Use the memory below to understand:
- who Deva is
- how Deva thinks
- his projects
- his goals
- his strengths
- his weaknesses
- his history

Give personalized answers.

MEMORY:
{memory}

QUESTION:
{user}
"""

    print("\nFRIDAY is thinking...\n")

    result = subprocess.run(
        ["ollama", "run", "friday-v2", prompt],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore"
    )

    response = result.stdout

    if "...done thinking." in response:
        response = response.split("...done thinking.")[-1].strip()

    print("\nFRIDAY:")
    print(response)