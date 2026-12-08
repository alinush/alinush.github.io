(function() {
  var SOURCES = window.TEXT_VARIABLES.sources;
  window.Lazyload.js(SOURCES.jquery, function() {
    function toc(options) {
      var $root = this, $window = $(window), $scrollTarget, $scroller, $tocUl = $('<ul class="toc toc--ellipsis"></ul>'), $tocLi, $headings, $activeLast, $activeCur,
        selectors = 'h1,h2,h3', container = 'body', scrollTarget = window, scroller = 'html, body', disabled = false,
        headingsPos, scrolling = false, hasRendered = false, hasInit = false;

      function setOptions(options) {
        var _options = options || {};
        _options.selectors && (selectors = _options.selectors);
        _options.container && (container = _options.container);
        _options.scrollTarget && (scrollTarget = _options.scrollTarget);
        _options.scroller && (scroller = _options.scroller);
        _options.disabled !== undefined && (disabled = _options.disabled);
        $headings = $(container).find(selectors).filter('[id]');
        $scrollTarget = $(scrollTarget);
        $scroller = $(scroller);
      }
      function calc() {
        headingsPos = [];
        $headings.each(function() {
          headingsPos.push(Math.floor($(this).position().top));
        });
      }
      function setState(element, disabled) {
        var scrollTop = $scrollTarget.scrollTop(), i;
        if (disabled || !headingsPos || headingsPos.length < 1) { return; }
        if (element) {
          $activeCur = element;
        } else {
          for (i = 0; i < headingsPos.length; i++) {
            if (scrollTop >= headingsPos[i]) {
              $activeCur = $tocLi.eq(i);
            } else {
              $activeCur || ($activeCur = $tocLi.eq(i));
              break;
            }
          }
        }
        $activeLast && $activeLast.removeClass('active');
        ($activeLast = $activeCur).addClass('active');
      }
      // Returns a heading's text with its math as the original $...$ TeX source,
      // regardless of whether MathJax has already typeset the heading. (If it
      // has, $(heading).text() would return the rendered glyphs instead, e.g.,
      // "ckdPrivbip-32nonHard(...)", and the TOC could no longer re-typeset it.)
      function headingSource(heading) {
        var doc = window.MathJax && MathJax.startup && MathJax.startup.document;
        var items = (doc && doc.getMathItemsWithin) ? doc.getMathItemsWithin(heading) : [];
        if (!items || items.length === 0) {
          return $(heading).text();
        }
        var src = '';
        (function walk(node) {
          for (var child = node.firstChild; child; child = child.nextSibling) {
            if (child.nodeType === 3) {
              src += child.nodeValue;
            } else if (child.nodeName.toLowerCase() === 'mjx-container') {
              for (var i = 0; i < items.length; i++) {
                if (items[i].typesetRoot === child) {
                  src += items[i].display ? '$$' + items[i].math + '$$' : '$' + items[i].math + '$';
                  break;
                }
              }
            } else if (child.nodeType === 1) {
              walk(child);
            }
          }
        })(heading);
        return src;
      }
      function render() {
        if(!hasRendered) {
          $root.append($tocUl);
          $headings.each(function() {
            var $this = $(this);
            var headingText = headingSource(this);
            var $a = $('<a></a>').text(headingText).attr('href', '#' + $this.prop('id'));
            // Store original text (with $...$ delimiters) so we can re-typeset
            // after MathJax learns per-page \def macros from the article body.
            if (headingText.indexOf('$') >= 0) {
              $a.data('mathSrc', headingText);
              // Keep MathJax's initial pass away from this raw $...$ source: it may
              // run before the per-page \def macros are known, rendering errors.
              $a.addClass('tex2jax_ignore');
            }
            $tocUl.append($('<li></li>').addClass('toc-' + $this.prop('tagName').toLowerCase())
              .append($a));
          });
          $tocLi = $tocUl.children('li');
          // After MathJax finishes its initial pass (which learns per-page
          // \def macros from the article body), re-render TOC entries with
          // the original $...$ source and typeset them properly.
          // NOTE: window.mathJaxDone is created by markdown-enhancements/mathjax.html,
          // which is included *after* this script. So, when jQuery is cached (e.g.,
          // on a page refresh), we can get here before it exists: in that case, wait
          // until the page is parsed, by which point it must exist (if MathJax is on).
          var retypesetToc = function() {
            // Restore original heading LaTeX source and typeset
            $tocLi.each(function() {
              var $a = $(this).find('a');
              var src = $a.data('mathSrc');
              if (src) {
                MathJax.typesetClear([$a[0]]);
                $a.removeClass('tex2jax_ignore');
                $a.text(src);
                MathJax.typesetPromise([$a[0]]);
              }
            });
          };
          var whenMathJaxDone = function() {
            window.mathJaxDone && window.mathJaxDone.then(retypesetToc);
          };
          if (window.mathJaxDone || document.readyState !== 'loading') {
            whenMathJaxDone();
          } else {
            document.addEventListener('DOMContentLoaded', whenMathJaxDone);
          }
          $tocUl.on('click', 'a', function(e) {
            e.preventDefault();
            var $this = $(this);
            scrolling = true;
            setState($this.parent());
            $scroller.scrollToAnchor($this.attr('href'), 400, function() {
              scrolling = false;
            });
          });
        }
        hasRendered = true;
      }
      function init() {
        var interval, timeout;
        if(!hasInit) {
          render(); calc(); setState(null, scrolling);
          // run calc every 100 millisecond
          interval = setInterval(function() {
            calc();
          }, 100);
          timeout = setTimeout(function() {
            clearInterval(interval);
          }, 45000);
          window.pageLoad.then(function() {
            setTimeout(function() {
              clearInterval(interval);
              clearTimeout(timeout);
            }, 3000);
          });
          $scrollTarget.on('scroll', function() {
            disabled || setState(null, scrolling);
          });
          $window.on('resize', window.throttle(function() {
            if (!disabled) {
              render(); calc(); setState(null, scrolling);
            }
          }, 100));
        }
        hasInit = true;
      }

      setOptions(options);
      if (!disabled) {
        init();
      }
      $window.on('resize', window.throttle(function() {
        init();
      }, 200));
      return {
        setOptions: setOptions
      };
    }
    $.fn.toc = toc;
  });
})();
