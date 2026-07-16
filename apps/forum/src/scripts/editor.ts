

import { createEditor, FORMAT_TEXT_COMMAND, $getRoot, $createParagraphNode, $createTextNode } from "lexical";
import { $generateHtmlFromNodes } from "@lexical/html";

function initEditors(): void {
  document.querySelectorAll<HTMLTextAreaElement>("textarea[data-editor]").forEach((textarea) => {
    if (textarea.dataset.editorInitialized) return;
    textarea.dataset.editorInitialized = "true";

    const wrapper = document.createElement("div");
    wrapper.className = "lexical-wrapper";

    const toolbar = document.createElement("div");
    toolbar.className = "lexical-toolbar";
    const buttons: Array<{ cmd: typeof FORMAT_TEXT_COMMAND; param: "bold" | "italic" | "strikethrough" | "code"; label: string; title: string }> = [
      { cmd: FORMAT_TEXT_COMMAND, param: "bold", label: "B", title: "Bold" },
      { cmd: FORMAT_TEXT_COMMAND, param: "italic", label: "I", title: "Italic" },
      { cmd: FORMAT_TEXT_COMMAND, param: "strikethrough", label: "S", title: "Strikethrough" },
      { cmd: FORMAT_TEXT_COMMAND, param: "code", label: "<>", title: "Code" },
    ];
    for (const btn of buttons) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "lexical-tb-btn";
      el.title = btn.title;
      el.textContent = btn.label;
      el.addEventListener("click", (e) => {
        e.preventDefault();
        editor.dispatchCommand(btn.cmd, btn.param);
        editor.focus();
      });
      toolbar.appendChild(el);
    }
    wrapper.appendChild(toolbar);

    const editorContainer = document.createElement("div");
    editorContainer.className = "lexical-editor";
    editorContainer.setAttribute("role", "textbox");
    editorContainer.setAttribute("aria-multiline", "true");
    editorContainer.tabIndex = 0;
    wrapper.appendChild(editorContainer);

    const htmlInput = document.createElement("input");
    htmlInput.type = "hidden";
    htmlInput.name = textarea.name + "Html";
    const jsonInput = document.createElement("input");
    jsonInput.type = "hidden";
    jsonInput.name = textarea.name + "Json";
    wrapper.appendChild(htmlInput);
    wrapper.appendChild(jsonInput);

    textarea.parentNode?.insertBefore(wrapper, textarea);
    textarea.style.display = "none";

    const editor = createEditor({
      namespace: "ForumEditor",
      theme: {
        text: {
          bold: "lexical-bold",
          italic: "lexical-italic",
          strikethrough: "lexical-strikethrough",
          code: "lexical-code",
        },
        paragraph: "lexical-paragraph",
      },
      onError: (err) => console.error("Lexical error:", err),
    });

    editor.setRootElement(editorContainer);

    const initialText = textarea.value.trim();
    if (initialText) {
      editor.update(
        () => {
          $getRoot().clear();
          const p = $createParagraphNode();
          p.append($createTextNode(initialText));
          $getRoot().append(p);
        },
        { discrete: true }
      );
    }

    editor.registerUpdateListener(() => {
      editor.read(() => {
        const html = $generateHtmlFromNodes(editor, null);
        const textContent = $getRoot().getTextContent();
        htmlInput.value = html;
        jsonInput.value = JSON.stringify($getRoot().exportJSON());
        textarea.value = textContent;
      });
    });

    editorContainer.addEventListener("click", () => editor.focus());
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEditors);
  } else {
    initEditors();
  }
}
