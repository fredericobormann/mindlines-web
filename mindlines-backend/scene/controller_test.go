package scene

import (
	"github.com/fredericobormann/mindlines-web/mindlines-backend/helper"
	"github.com/stretchr/testify/assert"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestController_GetSceneList(t *testing.T) {
	tm := setupTest()
	defer cleanUp()
	router := setupRouter(tm)

	w := httptest.NewRecorder()
	req, _ := http.NewRequest("GET", "/scenes", nil)
	router.ServeHTTP(w, req)

	assert.Equal(t, 200, w.Code)

	res, err := helper.Unmarshal[[]MetaScene](w.Body.Bytes())
	if assert.NoError(t, err) {
		name := (*res)[0].Name
		assert.Equal(t, "Testscene", name)
	}
}

func TestController_GetScene(t *testing.T) {
	tm := setupTest()
	defer cleanUp()
	router := setupRouter(tm)

	w := httptest.NewRecorder()
	req, _ := http.NewRequest("GET", "/scenes/42", nil)
	router.ServeHTTP(w, req)

	assert.Equal(t, 200, w.Code)

	res, err := helper.Unmarshal[SceneDto](w.Body.Bytes())
	if assert.NoError(t, err) {
		name := res.Name
		assert.Equal(t, "Testscene", name)
	}
}

func TestController_LearnLine(t *testing.T) {
	tm := setupTest()
	defer cleanUp()
	router := setupRouter(tm)

	w := httptest.NewRecorder()
	req, _ := http.NewRequest("POST", "/scenes/42?lineIndex=0&rating=3", nil)
	router.ServeHTTP(w, req)

	assert.Equal(t, 200, w.Code)

	res, err := helper.Unmarshal[SceneDto](w.Body.Bytes())
	if assert.NoError(t, err) {
		name := res.Name
		assert.Equal(t, "Testscene", name)
		assert.Equal(t, "4 days", res.Content[0].ReviewTimes.Good)
	}

	w = httptest.NewRecorder()
	req, _ = http.NewRequest("GET", "/scenes/42", nil)
	router.ServeHTTP(w, req)

	assert.Equal(t, 200, w.Code)

	res, err = helper.Unmarshal[SceneDto](w.Body.Bytes())
	if assert.NoError(t, err) {
		assert.Equal(t, "4 days", res.Content[0].ReviewTimes.Good)
	}
}

func TestController_LearnLineRejectsBadRequests(t *testing.T) {
	tm := setupTest()
	defer cleanUp()
	router := setupRouter(tm)

	cases := []struct {
		name   string
		url    string
		status int
	}{
		{"line index past the last line", "/scenes/42?lineIndex=2&rating=3", http.StatusBadRequest},
		{"negative line index", "/scenes/42?lineIndex=-1&rating=3", http.StatusBadRequest},
		{"line index not a number", "/scenes/42?lineIndex=abc&rating=3", http.StatusBadRequest},
		{"line index missing", "/scenes/42?rating=3", http.StatusBadRequest},
		{"rating below again", "/scenes/42?lineIndex=0&rating=0", http.StatusBadRequest},
		{"rating above easy", "/scenes/42?lineIndex=0&rating=5", http.StatusBadRequest},
		{"rating missing", "/scenes/42?lineIndex=0", http.StatusBadRequest},
		{"scene index wrapping uint8", "/scenes/300?lineIndex=0&rating=3", http.StatusBadRequest},
		{"unknown scene", "/scenes/43?lineIndex=0&rating=3", http.StatusNotFound},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			req, _ := http.NewRequest("POST", tc.url, nil)
			router.ServeHTTP(w, req)
			assert.Equal(t, tc.status, w.Code)
		})
	}

	// None of the rejected requests may have changed the stored card.
	w := httptest.NewRecorder()
	req, _ := http.NewRequest("GET", "/scenes/42", nil)
	router.ServeHTTP(w, req)
	assert.Equal(t, http.StatusOK, w.Code)

	res, err := helper.Unmarshal[SceneDto](w.Body.Bytes())
	if assert.NoError(t, err) {
		assert.Equal(t, "10m0s", res.Content[0].ReviewTimes.Good, "card should still be unlearned")
	}
}

func TestController_GetSceneRejectsOutOfRangeIndex(t *testing.T) {
	tm := setupTest()
	defer cleanUp()
	router := setupRouter(tm)

	cases := []struct {
		name   string
		url    string
		status int
	}{
		// 300 would wrap to 44 and 298 to 42, which used to serve the wrong scene.
		{"index beyond uint8", "/scenes/300", http.StatusBadRequest},
		{"index wrapping onto an existing scene", "/scenes/298", http.StatusBadRequest},
		{"negative index", "/scenes/-1", http.StatusBadRequest},
		{"index not a number", "/scenes/abc", http.StatusBadRequest},
		{"unknown scene", "/scenes/43", http.StatusNotFound},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			req, _ := http.NewRequest("GET", tc.url, nil)
			router.ServeHTTP(w, req)
			assert.Equal(t, tc.status, w.Code)
		})
	}
}
