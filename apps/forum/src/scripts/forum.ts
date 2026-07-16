

export const forumScript = `
(function () {
  "use strict";

  function resetTurnstile() {
    if (typeof turnstile !== "undefined") turnstile.reset();
  }

  function isValidEmail(email) {
    return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email);
  }

  function getStatusElement(form) {
    const selector = form.dataset.status;
    if (selector) {
      return document.querySelector(selector);
    }
    return form.querySelector(".form-status");
  }

  function setLoading(button, loading, loadingText) {
    if (!button) return;
    if (loading) {
      button.dataset.originalText = button.textContent;
      button.textContent = loadingText || "Sending...";
      button.disabled = true;
    } else {
      button.textContent = button.dataset.originalText || "Submit";
      button.disabled = false;
    }
  }

  function serializeForm(form) {
    const data = {};
    form.querySelectorAll("input[name], textarea[name], select[name]").forEach(function (el) {
      if (el.name === "cf-turnstile-response") return;
      if (el.type === "radio" && !el.checked) return;
      if (el.type === "checkbox") {
        data[el.name] = el.checked;
        return;
      }

      if (el.matches('textarea[data-editor]')) return;
      data[el.name] = el.value.trim();
    });

    form.querySelectorAll("input[type=hidden][name$=Html], input[type=hidden][name$=Json]").forEach(function (el) {
      const key = el.name;
      data[key] = el.value;
    });
    return data;
  }

  function validateForm(form) {
    let firstError = null;
    form.querySelectorAll("input[name], textarea[name], select[name]").forEach(function (el) {
      if (el.name === "cf-turnstile-response") return;

      const value = el.value.trim();

      if (el.required && !value) {
        firstError = firstError || (el.dataset.error || "Please fill in all required fields.");
      }

      if (el.type === "email" && value && !isValidEmail(value)) {
        firstError = firstError || (el.dataset.error || "Please enter a valid email.");
      }

      const minLength = parseInt(el.dataset.minLength, 10);
      if (!isNaN(minLength) && value.length < minLength) {
        firstError = firstError || (el.dataset.error || "A field is too short.");
      }
    });
    return firstError;
  }

  document.querySelectorAll("[data-turnstile-form]").forEach(function (form) {
    if (!(form instanceof HTMLFormElement)) return;
    if (form.dataset.turnstileForm === "initialized") return;
    form.dataset.turnstileForm = "initialized";

    const status = getStatusElement(form);
    const action = form.dataset.action || form.action;
    const submitBtn = form.querySelector('button[type="submit"]');
    const loadingText = form.dataset.loadingText;
    const successText = form.dataset.successText;

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (status) {
        status.hidden = true;
        status.textContent = "";
      }

      const tokenInput = form.querySelector('[name="cf-turnstile-response"]');
      const token = tokenInput?.value;

      if (!token) {
        if (status) {
          status.textContent = "Please complete the CAPTCHA.";
          status.hidden = false;
        }
        return;
      }

      const validationError = validateForm(form);
      if (validationError) {
        if (status) {
          status.textContent = validationError;
          status.hidden = false;
        }
        return;
      }

      const payload = serializeForm(form);
      const isAuthForm = form.dataset.authForm !== undefined;
      const headers = { "Content-Type": "application/json" };
      if (token) {
        headers["x-turnstile-token"] = token;
      }

      setLoading(submitBtn, true, loadingText);

      try {
        const resp = await fetch(action, {
          method: "POST",
          headers: headers,
          body: JSON.stringify(payload),
        });
        const data = await resp.json().catch(function () {
          return { status: "Something went wrong." };
        });          if (resp.ok) {
          if (status) {
            status.textContent = successText || "Saved.";
            status.hidden = false;
          }
          form.reset();
          resetTurnstile();
          if (data.redirect) {
            window.location.href = data.redirect;
          } else if (isAuthForm) {
            window.location.href = "/";
          }
        } else {
          if (status) {
            status.textContent = data.message || data.error?.message || data.status || "Something went wrong.";
            status.hidden = false;
          }
          resetTurnstile();
        }
      } catch {
        if (status) {
          status.textContent = "Network error. Please try again.";
          status.hidden = false;
        }
        resetTurnstile();
      } finally {
        setLoading(submitBtn, false);
      }
    });
  });
})();
`;
