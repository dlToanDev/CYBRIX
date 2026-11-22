import pytest

from cyberguard_vision.config import SeatRoi
from cyberguard_vision.roi import Box, assign_people_to_seats


def test_foot_mapping_aisle_and_max_confidence():
    seats = [SeatRoi("S-08", [(0, 0), (.5, 0), (.5, 1), (0, 1)])]
    assert assign_people_to_seats([Box(5, 0, 35, 80, .8), Box(5, 10, 35, 90, .9)], seats, 100, 100) == {"S-08": .9}
    assert assign_people_to_seats([Box(70, 0, 90, 80, .8)], seats, 100, 100) == {}


def test_shared_boundary_uses_largest_iou():
    seats = [SeatRoi("wide", [(0, 0), (.5, 0), (.5, 1), (0, 1)]),
             SeatRoi("thin", [(.5, 0), (.6, 0), (.6, 1), (.5, 1)])]
    assert assign_people_to_seats([Box(40, 40, 60, 80, .9)], seats, 100, 100) == {"thin": .9}


def test_concave_polygon_and_resolution_invariance():
    seats = [SeatRoi("S-08", [(0, 0), (1, 0), (1, .4), (.4, .4), (.4, 1), (0, 1)])]
    for scale in [100, 200, 960]:
        assert assign_people_to_seats([Box(.1*scale, 0, .3*scale, .9*scale, .8)], seats, scale, scale) == {"S-08": .8}
        assert assign_people_to_seats([Box(.6*scale, 0, .8*scale, .9*scale, .8)], seats, scale, scale) == {}
    with pytest.raises(ValueError):
        Box(1, 0, 0, 1, .8)
