#include "str_match.h"
#include <algorithm>
#include <cctype>

bool matches_icase(const std::string& name, const std::string& s) {
    if (s.size() > name.size()) return false;
    auto it = std::search(
        name.begin(), name.end(),
        s.begin(), s.end(),
        [](unsigned char ch1, unsigned char ch2) {
            return std::tolower(ch1) == std::tolower(ch2);
        }
    );
    return it != name.end();
}
