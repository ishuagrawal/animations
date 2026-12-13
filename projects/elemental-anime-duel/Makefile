CXX = clang++
FLAGS = -std=c++20 -Wall -Wextra -Wno-unused-parameter -Wno-unused-function -Wno-missing-field-initializers -fobjc-arc -fno-math-errno -fno-trapping-math -ffp-contract=fast -fno-strict-aliasing
LINK = -framework Metal -framework Foundation -framework CoreGraphics -framework ImageIO -framework CoreServices
sources = $(wildcard src/*.inc src/*.hpp src/*.h src/*.mm)
all: build/solstice
build/solstice: $(sources) Makefile
	@mkdir -p build
	$(CXX) $(FLAGS) -O3 src/main.mm -o $@ $(LINK)
dev: build/look
build/look: $(sources) Makefile
	@mkdir -p build
	$(CXX) $(FLAGS) -O1 src/main.mm -o $@ $(LINK)
audit: build/audit
	./build/audit build
build/audit: $(sources) tools/audit.cpp Makefile
	@mkdir -p build
	$(CXX) -std=c++20 -Isrc tools/audit.cpp -o $@
quick: build/blocking
build/blocking: $(sources) Makefile
	@mkdir -p build
	$(CXX) $(FLAGS) -O0 src/main.mm -o $@ $(LINK)
build/pinion: $(sources) tools/pinion.cpp Makefile
	$(CXX) -std=c++20 -O1 -Isrc tools/pinion.cpp -o $@
