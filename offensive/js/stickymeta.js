// The author line under each comment (theme.css .comment_meta) is sticky, so
// a comment taller than the screen keeps its author in view. Safari pays for
// every sticky element on every frame, so on a long thread typing and
// scrolling lag on iOS. This keeps only the comments near the bottom of the
// scroll box sticky, which is the only place an author line can stick.
// Without this script every author line stays sticky.
(function() {
	function stickOnlyNearBottom(list, root) {
		if(!list || !("IntersectionObserver" in window))
			return;
		// the bottom half of the scroll box and as much again below it, so a
		// comment is already sticky when its top scrolls into view.
		var observer = new IntersectionObserver(function(changes) {
			changes.forEach(function(change) {
				change.target.toggleAttribute("data-near-bottom", change.isIntersecting);
			});
		}, { root: root, rootMargin: "-50% 0px 50% 0px" });

		function watch(node) {
			if(node.nodeType === Node.ELEMENT_NODE && node.matches(".entry"))
				observer.observe(node);
		}

		list.querySelectorAll(".entry").forEach(watch);
		// comments arrive later from the realtime socket and the quick comment window's fetch
		new MutationObserver(function(records) {
			records.forEach(function(record) {
				record.addedNodes.forEach(watch);
				record.removedNodes.forEach(function(node) {
					if(node.nodeType === Node.ELEMENT_NODE)
						observer.unobserve(node);
				});
			});
		}).observe(list, { childList: true });
		list.setAttribute("data-sticky-meta", "near-bottom");
	}

	function init() {
		// the comments page scrolls the page; the quick comment window scrolls its list.
		stickOnlyNearBottom(document.getElementById("commentList"), null);
		var rows = document.getElementById("qc_commentrows");
		stickOnlyNearBottom(rows, rows);
	}

	if(document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", init);
	else
		init();
})();
