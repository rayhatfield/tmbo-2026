/******************************************************************************
 * quick comments
 *
 * the quick comment box (#qc_dialog in pages/pic.php) is a modal <dialog>:
 * the browser centers it, keeps focus inside it, and closes it on escape.
 * a click outside it closes it too. styles/pic.css sizes it to its contents
 * and lets the comment list scroll; on a desktop it can be dragged by its
 * title and resized from its corner, and it stays where it was put.
 *****************************************************************************/

const qc = (function() {
	'use strict';

	// set by init(), once the page is there
	let dialog = null, title, form, comment, comments, commentRows;
	let loading = false;
	let scrollTop = 0;

	function canComment() {
		return !form.hidden;
	}

	// the title says what the box holds
	function headers() {
		if(loading) {
			return;
		}
		const any = commentRows.children.length > 0;
		comments.hidden = !any;
		if(canComment()) {
			title.textContent = any ? "let's hear it" : "first post!";
		} else {
			title.textContent = any ? "the dorks who came before you said:" : "nothing to see here, move along";
		}
	}

	function atBottom() {
		return commentRows.scrollTop > 0
			&& commentRows.scrollTop >= commentRows.scrollHeight - commentRows.clientHeight - 1;
	}

	// the comments, fresh each time the box opens
	function load() {
		if(loading) {
			return;
		}
		loading = true;
		comments.hidden = false;
		if(commentRows.children.length == 0) {
			commentRows.textContent = "loading…";
		}
		const fileid = new URLSearchParams(location.search).get("id");
		fetch("/offensive/ui/api.php/getcomments.html?" + new URLSearchParams({ fileid: fileid })).then(function(response) {
			if(!response.ok) {
				throw new Error("getcomments: " + response.status);
			}
			return response.text();
		}).then(function(html) {
			const template = document.createElement("template");
			template.innerHTML = html;
			const list = template.content.getElementById("comments");
			if(!list) {
				throw new Error("getcomments: no comments");
			}
			const wasAtBottom = atBottom();
			commentRows.replaceChildren(...list.querySelectorAll(":scope > .entry"));
			loading = false;
			headers();
			// someone who had read to the end sees what's new, a screenful at most
			if(wasAtBottom) {
				commentRows.scrollTo({
					top: Math.min(commentRows.scrollTop + commentRows.clientHeight, commentRows.scrollHeight),
					behavior: "smooth"
				});
			}
		}).catch(function(error) {
			console.error(error);
			loading = false;
			commentRows.textContent = "fuck. try again?";
		});
	}

	function open() {
		if(!dialog || dialog.open) {
			return;
		}
		dialog.showModal();
		commentRows.scrollTop = scrollTop;
		// the comment box keeps its text and caret while the box is closed
		if(canComment() && comment) {
			comment.focus();
		}
		load();
	}

	function init() {
		dialog = document.getElementById("qc_dialog");
		if(!dialog) {
			return;
		}
		title = document.getElementById("qc_title");
		form = document.getElementById("qc_form");
		comment = document.getElementById("qc_comment");
		comments = document.getElementById("qc_comments");
		commentRows = document.getElementById("qc_commentrows");

		dialog.addEventListener("close", function() {
			scrollTop = commentRows.scrollTop;
		});

		dialog.querySelector(".qc_close").addEventListener("click", function() {
			dialog.close();
		});

		// a click outside the box closes it, for browsers without closedby. the
		// press has to start outside too, so a text selection dragged past the
		// edge doesn't.
		function outside(e) {
			const box = dialog.getBoundingClientRect();
			return e.target == dialog && (e.clientX < box.left || e.clientX > box.right
				|| e.clientY < box.top || e.clientY > box.bottom);
		}
		let pressedOutside = false;
		dialog.addEventListener("pointerdown", function(e) {
			pressedOutside = outside(e);
		});
		dialog.addEventListener("click", function(e) {
			if(pressedOutside && outside(e)) {
				dialog.close();
			}
			pressedOutside = false;
		});

		// dragging by the title, with a mouse
		const header = dialog.querySelector(":scope > header");
		header.addEventListener("pointerdown", function(e) {
			if(e.pointerType != "mouse" || e.button != 0 || e.target.closest("button")) {
				return;
			}
			e.preventDefault();
			const box = dialog.getBoundingClientRect();
			const dx = e.clientX - box.left, dy = e.clientY - box.top;
			header.setPointerCapture(e.pointerId);
			dialog.dataset.moved = "";
			function move(e) {
				const left = Math.min(Math.max(0, e.clientX - dx), window.innerWidth - box.width);
				const top = Math.min(Math.max(0, e.clientY - dy), window.innerHeight - header.offsetHeight);
				dialog.style.left = left + "px";
				dialog.style.top = top + "px";
				// styles/pic.css keeps the bottom on the screen
				dialog.style.setProperty("--qc-top", top + "px");
			}
			function stop() {
				header.removeEventListener("pointermove", move);
				header.removeEventListener("pointerup", stop);
				header.removeEventListener("pointercancel", stop);
			}
			move(e);
			header.addEventListener("pointermove", move);
			header.addEventListener("pointerup", stop);
			header.addEventListener("pointercancel", stop);
		});

		form.addEventListener("submit", function(e) {
			e.preventDefault();
			const data = new FormData(form);
			dialog.close();
			handle_comment_post(data.get("comment") || "", data.get("vote") || "",
				data.has("offensive") ? "1" : "0", data.has("repost") ? "1" : "0",
				data.has("subscribe") ? "1" : "0");
		});
	}

	if(document.readyState == "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}

	return {
		open: open,
		// after a post went through
		reset: function() {
			if(form) {
				form.reset();
			}
		},
		isOpen: function() {
			return !!dialog && dialog.open;
		}
	};
})();

/******************************************************************************
 * global actions
 *****************************************************************************/

// the page's keyboard shortcuts (handle_keypress in pages/pic.php), except
// while the quick comment box is open: its keys are for typing.
document.addEventListener("keydown", function(e) {
	if(!qc.isOpen()) {
		handle_keypress(e);
	}
});

// perform a vote. The object here is the div that belongs to this vote link
function do_vote(o) {
  if(!o.parent().hasClass('on')) {
    return;
  }
  
	// make sure we can't vote again
	$("#votelinks a").off();			// remove click event handler

	vote = o.attr("id");				
	imageid = getURLParam("id");

	if(vote == "good") {
		handle_comment_post("", "this is good", "", "0", "0", "0");
	} else {
		handle_comment_post("", "this is bad", "", "0", "0", "0");
	}
}

function handle_comment_post(comment, vote, tmbo, repost, subscribe) {
	var fileid = getURLParam("id");
	if(comment == undefined) comment = "";
	if(vote == undefined) vote = "";
	if(tmbo == undefined) tmbo = "0";
	if(repost == undefined) repost = "0";
	if(subscribe == undefined) subscribe = "0";
	
	// we just clicked the 'go' button without selecting anything
	if(comment == "" && (vote == "novote" || vote == "") && tmbo == 0 && repost == 0 && subscribe == 0)
		return;
		
	if(vote == "this is good" || vote == "this is bad") {
		disable_voting();
	}
	
	// post the submit data using ajax
	$.post("/offensive/api.php/postcomment.php", {
		  fileid: fileid,
		  comment: comment,
		  vote: vote,
		  offensive: tmbo,
		  repost: repost,
		  subscribe: subscribe
		}, function(data) {
			// if you made a comment or you voted 'this is bad', you have auto-subscribed to the thread
			if(comment != '' || vote == "this is bad" || subscribe != "0") {
				toggle_subscribe("subscribe", fileid, $("#subscribeLink"));
			}
			
			qc.reset();
			// drafts.js keeps unsent comments; this one made it
			if(comment != "") {
				document.dispatchEvent(new CustomEvent("tmbo:commentposted", { detail: { fileid: fileid } }));
			}

			// disable voting
			if(vote == "this is good" || vote == "this is bad") {
				greyout_voting();
			}
		}
	);
}

function disable_voting() {
	// remove all hrefs from the a links inside that div
  $("#good").parent().find("a").removeAttr("href");
}

function greyout_voting() {
	$("#good").parent().removeClass("on").addClass("off");
	$("#qc_vote").remove();
}

/******************************************************************************
 * bound actions
 *****************************************************************************/

// handle a vote that was clicked on
function handle_vote(o,e)
{
	e.preventDefault();		// prevent the link to continue
	do_vote(o);
	return false;
}

/*! from: https://github.com/numist/jslib/blob/master/irsz.js */
function image_dimensions(image, func) {
  var attr_width = "max-width", attr_height = "max-height", units = "px", image_width, image_height;
  image = $(image);
  if(image.length != 1 || image.attr("src") == undefined) { return; }
  
  if(image.filter("["+attr_width+"]["+attr_height+"]").length == 1) {
    // found cached/supplied image dimensions
    var pixels_width, pixels_height;
    image_width = image.attr(attr_width);
    pixels_width = parseInt(image_width.endsWith(units)
                          ? image_width.substr(0, image_width.lastIndexOf(units))
                          : image_width);
    image_height = image.attr(attr_height);
    pixels_height = parseInt(image_height.endsWith(units)
                           ? image_height.substr(0, image_height.lastIndexOf(units))
                           : image_height);
    func(pixels_width, pixels_height);
  } else {
    // get dimensions from image. make a copy in memory to avoid css issues.
    $("<img/>")
      .attr("src", image.attr("src"))
      .load(function() {
        image_width = this.width, image_height = this.height;
        image.attr(attr_width, image_width+units).attr(attr_height, image_height+units);
        func(image_width, image_height);
      });
  }
}


/******************************************************************************
 * Global stuff
 *****************************************************************************/

// prevent sites from hosting this page in a frame;
if( window != top ) {
	top.location.href = window.location.href;
}

// get your image here
function theimage() { return $(document).find("a#imageLink img").last(); };

/******************************************************************************
 * Events: document ready
 *****************************************************************************/

$(document).ready(function() {
	// bind vote links
	$("#votelinks a").on("click", function(e) {
		return handle_vote($(this),e);
	});

	// bind subscribe link
	$("#subscribeLink").on("click", function(e) {
		return handle_subscribe($(this),e,$("#good").attr("name"));
	});
	$("#unsubscribeLink").on("click", function(e) {
		return handle_subscribe($(this),e,$("#good").attr("name"));
	});
	
	// bind quick link
	document.getElementById("quickcomment")?.addEventListener("click", function(e) {
		e.preventDefault();
		qc.open();
	});
	// the phone menu repeats it; close the menu so it doesn't cover the dialog
	document.querySelector('#picMenu a[href="#qc_dialog"]')?.addEventListener("click", function(e) {
		e.preventDefault();
		document.getElementById("picMenu").hidePopover();
		qc.open();
	});

	// bind instructions link
	$("#instruction_link a").on("click", function () {
		$("#instructions").toggle();
	});

	// show image dimensions
	image_dimensions(theimage(), function(width, height) {
		$("span#dimensions").append(`, ${width}x${height}`);
	});
});
