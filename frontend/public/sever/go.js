// The link for friends opens a version of their own, see frontend/sever/kent.
if (self === top && new URLSearchParams(location.search).has("kent")) location.replace("/sever/kent/");
