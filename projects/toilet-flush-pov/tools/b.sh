#!/bin/zsh
# tools/b.sh script.py args...   two Blenders of this project at a time (24 GB Mac, another job also renders)
while :; do for i in 1 2; do L=/tmp/flush-ride.$i.lock; if mkdir $L 2>/dev/null; then got=$L; break 2; fi; p=$(cat $L/pid 2>/dev/null); [ -n "$p" ] && ! kill -0 $p 2>/dev/null && rm -rf $L; done; sleep .7; done
echo $$ > $got/pid; trap "rm -rf $got" EXIT INT TERM
CYCLES_METAL_WORKING_SET_PERCENT=15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P "$@" 2>&1 | grep --line-buffered -vE "^(Fra:|Blender |Saved|Time|$)|Warning: (region|Python)|^[0-9:.]+ +(render|bke|blend)"
