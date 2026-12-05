const copyButton = document.querySelector('.copy-email');
const emailLink = document.querySelector('#contact-email');
const feedback = document.querySelector('.copy-feedback');
if (copyButton && emailLink && feedback) {
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    feedback.textContent = '';
    try {
      await navigator.clipboard.writeText(copyButton.dataset.email);
      feedback.textContent = copyButton.dataset.copied;
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(emailLink);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      feedback.textContent = copyButton.dataset.select;
    }
  });
}
