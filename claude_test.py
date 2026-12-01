import requests
from bs4 import BeautifulSoup
import re

def decode_secret_message(url):
    response = requests.get(url)
    soup = BeautifulSoup(response.text, "html.parser")

    # Extract all table cells
    cells = [td.get_text(strip=True) for td in soup.find_all('td')]

    # Skip header row: x-coordinate, Character, y-coordinate
    # Data comes in triplets after that
    data = []
    i = 0
    while i < len(cells) - 2:
        x_str = cells[i]
        char  = cells[i+1]
        y_str = cells[i+2]
        try:
            x = int(x_str)
            y = int(y_str)
            data.append((x, char, y))
            i += 3
        except ValueError:
            i += 1

    if not data:
        print("No data parsed.")
        return

    max_x = max(d[0] for d in data)
    max_y = max(d[2] for d in data)

    grid = {}
    for x, char, y in data:
        grid[(x, y)] = char

    for y in range(max_y + 1):
        row = ""
        for x in range(max_x + 1):
            row += grid.get((x, y), " ")
        print(row)

decode_secret_message("https://docs.google.com/document/d/e/2PACX-1vSvM5gDlNvt7npYHhp_XfsJvuntUhq184By5xO_pA4b_gCWeXb6dM6ZxwN8rE6S4ghUsCj2VKR21oEP/pub")